// @vitest-environment node
import Stripe from "stripe";
import { beforeEach, describe, expect, it, vi } from "vitest";
import {
  CatalogPriceMissingError,
  WebhookSignatureError,
} from "@/lib/stripe/errors";
import { createStripeGateway } from "@/lib/stripe/stripe-gateway";

const webhookSecret = "whsec_gateway_test";
// Offline: only the signature helpers run, which make no network calls.
const realStripe = new Stripe("sk_test_offline");

const fakeStripe = () => ({
  customers: { create: vi.fn().mockResolvedValue({ id: "cus_new" }) },
  prices: {
    list: vi.fn().mockResolvedValue({
      data: [
        { id: "price_ai", lookup_key: "ai_assistant" },
        { id: "price_pro", lookup_key: "care_pro" },
      ],
    }),
  },
  checkout: {
    sessions: {
      list: vi.fn().mockResolvedValue({ data: [] }),
      create: vi.fn().mockResolvedValue({
        id: "cs_test_1",
        url: "https://checkout.stripe.com/c/pay/cs_test_1",
        client_secret: "cs_test_1_secret",
      }),
    },
  },
  subscriptions: { update: vi.fn().mockResolvedValue({ id: "sub_1" }) },
  billingPortal: {
    sessions: {
      create: vi
        .fn()
        .mockResolvedValue({ url: "https://billing.stripe.com/p/session_1" }),
    },
  },
  webhooks: realStripe.webhooks,
});

const now = new Date("2026-11-01T12:10:00.000Z");
// Checkouts started in the same half hour share a key and an expiry
// (13:00 UTC), so an idempotent replay sends identical parameters.
const planCheckoutExpiresAt = Date.parse("2026-11-01T13:00:00.000Z") / 1000;

let stripe: ReturnType<typeof fakeStripe>;
let gateway: ReturnType<typeof createStripeGateway>;

const urls = {
  successUrl: "https://studio.test/portal/billing?checkout=success",
  cancelUrl: "https://studio.test/portal/billing?checkout=canceled",
};

beforeEach(() => {
  stripe = fakeStripe();
  gateway = createStripeGateway({
    stripe,
    webhookSecret: () => webhookSecret,
    now: () => now,
  });
});

describe("createCustomer", () => {
  it("tags the customer with the uid and retries safely", async () => {
    const customerId = await gateway.createCustomer({
      uid: "client-uid",
      email: "ada@example.com",
      name: "Ada Lovelace",
    });

    expect(customerId).toBe("cus_new");
    expect(stripe.customers.create).toHaveBeenCalledWith(
      {
        email: "ada@example.com",
        name: "Ada Lovelace",
        metadata: { uid: "client-uid" },
      },
      { idempotencyKey: "customer-client-uid" },
    );
  });

  it("leaves the name out when the profile has none", async () => {
    await gateway.createCustomer({
      uid: "client-uid",
      email: "ada@example.com",
      name: null,
    });

    expect(stripe.customers.create.mock.calls[0]?.[0]).not.toHaveProperty(
      "name",
    );
  });
});

describe("endSubscriptionAt", () => {
  it("cancels the subscription at the end of its term without prorating", async () => {
    await gateway.endSubscriptionAt({
      subscriptionId: "sub_1",
      endsAt: new Date("2027-11-02T00:00:00.000Z"),
    });

    const endsAt = Date.parse("2027-11-02T00:00:00.000Z") / 1000;
    expect(stripe.subscriptions.update).toHaveBeenCalledWith(
      "sub_1",
      { cancel_at: endsAt, proration_behavior: "none" },
      { idempotencyKey: `end-term-sub_1-${endsAt}` },
    );
  });
});

describe("createSubscriptionCheckout", () => {
  const planCheckout = {
    customerId: "cus_1",
    uid: "client-uid",
    plan: "ai_assistant",
    purchaseNumber: 1,
    returnUrl: urls.successUrl,
  } as const;

  it("starts an embedded Checkout for the plan's prices, found by lookup key", async () => {
    const checkout = await gateway.createSubscriptionCheckout(planCheckout);

    expect(checkout).toEqual({
      id: "cs_test_1",
      clientSecret: "cs_test_1_secret",
    });
    expect(stripe.prices.list).toHaveBeenCalledWith({
      lookup_keys: ["ai_assistant"],
      active: true,
    });
    expect(stripe.checkout.sessions.create).toHaveBeenCalledWith(
      {
        mode: "subscription",
        ui_mode: "embedded_page",
        customer: "cus_1",
        client_reference_id: "client-uid",
        line_items: [{ price: "price_ai", quantity: 1 }],
        metadata: { uid: "client-uid", plan: "ai_assistant" },
        subscription_data: {
          metadata: { uid: "client-uid", plan: "ai_assistant" },
        },
        return_url: urls.successUrl,
        expires_at: planCheckoutExpiresAt,
      },
      {
        idempotencyKey:
          "embedded-plan-checkout-client-uid-ai_assistant-1-996408",
      },
    );
  });

  it("reuses the client's open embedded Checkout for the same plan", async () => {
    stripe.checkout.sessions.list.mockResolvedValue({
      data: [
        {
          id: "cs_other",
          client_secret: "other_secret",
          ui_mode: "embedded_page",
          metadata: { plan: "care_pro" },
        },
        {
          id: "cs_hosted",
          client_secret: null,
          ui_mode: "hosted_page",
          metadata: { plan: "ai_assistant" },
        },
        {
          id: "cs_open",
          client_secret: "open_secret",
          ui_mode: "embedded_page",
          metadata: { plan: "ai_assistant" },
        },
      ],
    });

    const checkout = await gateway.createSubscriptionCheckout(planCheckout);

    expect(checkout).toEqual({ id: "cs_open", clientSecret: "open_secret" });
    expect(stripe.checkout.sessions.list).toHaveBeenCalledWith({
      customer: "cus_1",
      status: "open",
    });
    expect(stripe.checkout.sessions.create).not.toHaveBeenCalled();
  });

  it("uses a fresh key for the next purchase of a plan bought before", async () => {
    await gateway.createSubscriptionCheckout({
      ...planCheckout,
      plan: "care_pro",
      purchaseNumber: 2,
    });

    expect(stripe.checkout.sessions.create.mock.calls[0]?.[1]).toEqual({
      idempotencyKey: "embedded-plan-checkout-client-uid-care_pro-2-996408",
    });
  });

  it("explains how to fix a catalog that was never seeded", async () => {
    stripe.prices.list.mockResolvedValue({ data: [] });

    await expect(
      gateway.createSubscriptionCheckout({ ...planCheckout, plan: "care_pro" }),
    ).rejects.toThrow(CatalogPriceMissingError);
  });
});

describe("createPaymentCheckout", () => {
  it("charges the given amount once, labelled with the description", async () => {
    await gateway.createPaymentCheckout({
      customerId: "cus_1",
      uid: "client-uid",
      description: "Project deposit (50%)",
      amount: 475000,
      ...urls,
    });

    expect(stripe.checkout.sessions.create).toHaveBeenCalledWith({
      mode: "payment",
      customer: "cus_1",
      client_reference_id: "client-uid",
      line_items: [
        {
          quantity: 1,
          price_data: {
            currency: "usd",
            unit_amount: 475000,
            product_data: { name: "Project deposit (50%)" },
          },
        },
      ],
      metadata: { uid: "client-uid", description: "Project deposit (50%)" },
      payment_intent_data: {
        description: "Project deposit (50%)",
        metadata: { uid: "client-uid" },
      },
      success_url: urls.successUrl,
      cancel_url: urls.cancelUrl,
    });
  });
});

describe("createRequestCustomer", () => {
  it("tags the customer with the project request and retries safely", async () => {
    const customerId = await gateway.createRequestCustomer({
      projectRequestId: "request-1",
      email: "grace@example.com",
      name: "Grace Hopper",
    });

    expect(customerId).toBe("cus_new");
    expect(stripe.customers.create).toHaveBeenCalledWith(
      {
        email: "grace@example.com",
        name: "Grace Hopper",
        metadata: { projectRequestId: "request-1" },
      },
      { idempotencyKey: "customer-request-request-1" },
    );
  });
});

describe("createPaymentCheckout for a project request", () => {
  it("links the Checkout to the request and leaves out an unknown uid", async () => {
    await gateway.createPaymentCheckout({
      customerId: "cus_1",
      uid: null,
      projectRequestId: "request-1",
      description: "Project deposit (50%)",
      amount: 237500,
      ...urls,
    });

    expect(stripe.checkout.sessions.create).toHaveBeenCalledWith(
      expect.objectContaining({
        metadata: {
          projectRequestId: "request-1",
          description: "Project deposit (50%)",
        },
        payment_intent_data: {
          description: "Project deposit (50%)",
          metadata: { projectRequestId: "request-1" },
        },
      }),
    );
    expect(
      stripe.checkout.sessions.create.mock.calls[0]?.[0],
    ).not.toHaveProperty("client_reference_id");
  });
});

describe("createPortalSession", () => {
  it("returns the Customer Portal URL", async () => {
    const url = await gateway.createPortalSession({
      customerId: "cus_1",
      returnUrl: "https://studio.test/portal/billing",
    });

    expect(url).toBe("https://billing.stripe.com/p/session_1");
    expect(stripe.billingPortal.sessions.create).toHaveBeenCalledWith({
      customer: "cus_1",
      return_url: "https://studio.test/portal/billing",
    });
  });
});

describe("parseWebhookEvent", () => {
  const payload = JSON.stringify({
    id: "evt_1",
    object: "event",
    created: 1_775_000_000,
    type: "customer.created",
    data: { object: { id: "cus_1", object: "customer" } },
  });

  it("verifies the signature and maps the event", async () => {
    const signature = realStripe.webhooks.generateTestHeaderString({
      payload,
      secret: webhookSecret,
    });

    await expect(
      gateway.parseWebhookEvent(payload, signature),
    ).resolves.toEqual({
      id: "evt_1",
      type: "customer.created",
      createdAt: new Date(1_775_000_000 * 1000),
      billingEvent: { kind: "ignored", reason: expect.any(String) },
    });
  });

  it("rejects a payload signed with another secret", async () => {
    const signature = realStripe.webhooks.generateTestHeaderString({
      payload,
      secret: "whsec_someone_else",
    });

    await expect(
      gateway.parseWebhookEvent(payload, signature),
    ).rejects.toBeInstanceOf(WebhookSignatureError);
  });

  it("rejects a tampered payload", async () => {
    const signature = realStripe.webhooks.generateTestHeaderString({
      payload,
      secret: webhookSecret,
    });

    await expect(
      gateway.parseWebhookEvent(payload.replace("evt_1", "evt_2"), signature),
    ).rejects.toBeInstanceOf(WebhookSignatureError);
  });

  // On Cloudflare Workers the SDK verifies with WebCrypto, which is async
  // only: the synchronous constructEvent throws there.
  it("verifies with the WebCrypto provider Workers use", async () => {
    const signature = realStripe.webhooks.generateTestHeaderString({
      payload,
      secret: webhookSecret,
    });
    const subtleCrypto = Stripe.createSubtleCryptoProvider();
    const workersGateway = createStripeGateway({
      stripe: {
        ...fakeStripe(),
        webhooks: {
          constructEventAsync: (body, header, secret) =>
            realStripe.webhooks.constructEventAsync(
              body,
              header,
              secret,
              undefined,
              subtleCrypto,
            ),
        },
      },
      webhookSecret: () => webhookSecret,
      now: () => now,
    });

    await expect(
      workersGateway.parseWebhookEvent(payload, signature),
    ).resolves.toMatchObject({ id: "evt_1" });
  });
});
