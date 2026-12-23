// @vitest-environment node
import Stripe from "stripe";
import { beforeEach, describe, expect, it, vi } from "vitest";
import {
  CancellationNotReversibleError,
  CatalogPriceMissingError,
  CheckoutAlreadyCompletedError,
  ServiceChangedError,
  WebhookSignatureError,
} from "@/lib/stripe/errors";
import { createStripeGateway } from "@/lib/stripe/stripe-gateway";

const webhookSecret = "whsec_gateway_test";
// Offline: only the signature helpers run, which make no network calls.
const realStripe = new Stripe("sk_test_offline");

const fakeStripe = () => ({
  customers: {
    create: vi.fn().mockResolvedValue({ id: "cus_new" }),
    listPaymentMethods: vi.fn().mockResolvedValue({ data: [] }),
  },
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
      expire: vi.fn().mockResolvedValue({ id: "cs_expired" }),
      retrieve: vi.fn().mockResolvedValue({ id: "cs_auto", status: "open" }),
      create: vi.fn().mockResolvedValue({
        id: "cs_test_1",
        url: "https://checkout.stripe.com/c/pay/cs_test_1",
        client_secret: "cs_test_1_secret",
      }),
    },
  },
  subscriptions: {
    update: vi.fn().mockResolvedValue({ id: "sub_1" }),
    list: vi.fn().mockResolvedValue({ data: [], has_more: false }),
    retrieve: vi.fn().mockResolvedValue({
      id: "sub_1",
      metadata: {},
      items: {
        data: [
          {
            id: "si_1",
            price: {
              id: "price_old",
              product: "prod_website_care",
              unit_amount: 8000,
            },
          },
        ],
      },
    }),
  },
  invoices: {
    retrieve: vi.fn().mockResolvedValue({ id: "in_1", status: "paid" }),
    list: vi.fn().mockResolvedValue({
      data: [
        {
          id: "in_paid",
          number: "ARTEMIS-0002",
          status: "paid",
          total: 8560,
          currency: "usd",
          created: 1_775_000_000,
          invoice_pdf: "https://pay.stripe.com/invoice/in_paid/pdf",
          hosted_invoice_url: "https://invoice.stripe.com/i/in_paid",
        },
        {
          id: "in_open",
          number: "ARTEMIS-0003",
          status: "open",
          total: 8560,
          currency: "usd",
          created: 1_777_600_000,
          invoice_pdf: "https://pay.stripe.com/invoice/in_open/pdf",
          hosted_invoice_url: "https://invoice.stripe.com/i/in_open",
        },
        {
          id: "in_draft",
          number: null,
          status: "draft",
          total: 8560,
          currency: "usd",
          created: 1_780_000_000,
          invoice_pdf: null,
          hosted_invoice_url: null,
        },
      ],
      has_more: false,
    }),
  },
  paymentIntents: {
    retrieve: vi.fn().mockResolvedValue({
      id: "pi_1",
      latest_charge: {
        id: "ch_1",
        receipt_url: "https://pay.stripe.com/receipts/ch_1",
      },
    }),
  },
  invoicePayments: {
    list: vi.fn().mockResolvedValue({
      data: [{ payment: { type: "payment_intent", payment_intent: "pi_2" } }],
    }),
  },
  charges: {
    retrieve: vi.fn().mockResolvedValue({
      id: "ch_direct",
      receipt_url: "https://pay.stripe.com/receipts/ch_direct",
    }),
  },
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

const createGateway = (automaticTax = false) =>
  createStripeGateway({
    stripe,
    webhookSecret: () => webhookSecret,
    now: () => now,
    automaticTax,
  });

const urls = {
  successUrl: "https://studio.test/portal/billing?checkout=success",
  cancelUrl: "https://studio.test/portal/billing?checkout=canceled",
};

beforeEach(() => {
  stripe = fakeStripe();
  gateway = createGateway();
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

  it("adds tax with Stripe Tax when it is turned on", async () => {
    gateway = createGateway(true);

    await gateway.createSubscriptionCheckout(planCheckout);

    expect(stripe.checkout.sessions.create).toHaveBeenCalledWith(
      expect.objectContaining({
        automatic_tax: { enabled: true },
        customer_update: { address: "auto", name: "auto" },
      }),
      expect.anything(),
    );
  });

  it("explains how to fix a catalog that was never seeded", async () => {
    stripe.prices.list.mockResolvedValue({ data: [] });

    await expect(
      gateway.createSubscriptionCheckout({ ...planCheckout, plan: "care_pro" }),
    ).rejects.toThrow(CatalogPriceMissingError);
  });
});

const designLine = {
  description: "Discovery & UI/UX Design (50% deposit)",
  amount: 150000,
} as const;

const engineeringLine = {
  description: "Custom Engineering & Programming (50% deposit)",
  amount: 325000,
} as const;

const depositSummary =
  "Discovery & UI/UX Design (50% deposit) + Custom Engineering & Programming (50% deposit)";
describe("createPaymentRequestCheckout", () => {
  const requestCheckout = {
    customerId: "cus_1",
    uid: "client-uid",
    paymentRequestId: "pr_1",
    failedSessionIds: [],
    description: "Homepage design and 1 more service",
    items: [
      { description: "Homepage design", amount: 120000 },
      {
        description: "Booking integration",
        amount: 80000,
      },
    ],
    returnUrl: "https://studio.test/portal/payments/pr_1?checkout=success",
  } as const;

  const session = (overrides: Record<string, unknown>) => ({
    id: "cs_listed",
    status: "open",
    client_secret: "listed_secret",
    ui_mode: "embedded_page",
    metadata: { paymentRequestId: "pr_1" },
    ...overrides,
  });

  it("starts an embedded Checkout with one coded line per service", async () => {
    const checkout =
      await gateway.createPaymentRequestCheckout(requestCheckout);

    expect(checkout).toEqual({
      id: "cs_test_1",
      clientSecret: "cs_test_1_secret",
    });
    const owner = {
      uid: "client-uid",
      paymentRequestId: "pr_1",
    };
    expect(stripe.checkout.sessions.create).toHaveBeenCalledWith(
      {
        mode: "payment",
        ui_mode: "embedded_page",
        customer: "cus_1",
        client_reference_id: "client-uid",
        line_items: [
          {
            quantity: 1,
            price_data: {
              currency: "usd",
              unit_amount: 120000,
              tax_behavior: "exclusive",
              product_data: {
                name: "Homepage design",
                tax_code: "txcd_20030000",
              },
            },
          },
          {
            quantity: 1,
            price_data: {
              currency: "usd",
              unit_amount: 80000,
              tax_behavior: "exclusive",
              product_data: {
                name: "Booking integration",
                tax_code: "txcd_20030000",
              },
            },
          },
        ],
        metadata: { ...owner, description: requestCheckout.description },
        payment_intent_data: {
          description: requestCheckout.description,
          metadata: owner,
        },
        invoice_creation: {
          enabled: true,
          invoice_data: {
            description: requestCheckout.description,
            metadata: { ...owner, source: "checkout" },
          },
        },
        return_url: requestCheckout.returnUrl,
      },
      { idempotencyKey: "payment-request-checkout-pr_1-1" },
    );
  });

  it("adds tax with Stripe Tax when it is turned on", async () => {
    gateway = createGateway(true);

    await gateway.createPaymentRequestCheckout(requestCheckout);

    const [params] = stripe.checkout.sessions.create.mock.calls[0] ?? [];
    expect(params?.automatic_tax).toEqual({ enabled: true });
    expect(params?.customer_update).toEqual({ address: "auto", name: "auto" });
  });

  it("reuses the open Checkout for the same request, so two tabs can't pay twice", async () => {
    stripe.checkout.sessions.list.mockResolvedValue({
      data: [
        session({ id: "cs_other", metadata: { paymentRequestId: "pr_2" } }),
        session({ id: "cs_open", client_secret: "open_secret" }),
      ],
    });

    const checkout =
      await gateway.createPaymentRequestCheckout(requestCheckout);

    expect(checkout).toEqual({ id: "cs_open", clientSecret: "open_secret" });
    expect(stripe.checkout.sessions.list).toHaveBeenCalledWith({
      customer: "cus_1",
      limit: 100,
    });
    expect(stripe.checkout.sessions.create).not.toHaveBeenCalled();
  });

  it("refuses a new Checkout once one for the request has completed", async () => {
    stripe.checkout.sessions.list.mockResolvedValue({
      data: [session({ id: "cs_done", status: "complete" })],
    });

    await expect(
      gateway.createPaymentRequestCheckout(requestCheckout),
    ).rejects.toThrow(CheckoutAlreadyCompletedError);
    expect(stripe.checkout.sessions.create).not.toHaveBeenCalled();
  });

  it("starts the next attempt after an earlier one expired", async () => {
    stripe.checkout.sessions.list.mockResolvedValue({
      data: [session({ id: "cs_old", status: "expired" })],
    });

    await gateway.createPaymentRequestCheckout(requestCheckout);

    expect(stripe.checkout.sessions.create.mock.calls[0]?.[1]).toEqual({
      idempotencyKey: "payment-request-checkout-pr_1-2",
    });
  });

  it("lets the client retry after a bank debit failed", async () => {
    stripe.checkout.sessions.list.mockResolvedValue({
      data: [session({ id: "cs_failed", status: "complete" })],
    });

    await gateway.createPaymentRequestCheckout({
      ...requestCheckout,
      failedSessionIds: ["cs_failed"],
    });

    expect(stripe.checkout.sessions.create).toHaveBeenCalledOnce();
  });

  it("links the payment to the project request it came from", async () => {
    await gateway.createPaymentRequestCheckout({
      ...requestCheckout,
      projectRequestId: "request-1",
    });

    const [params] = stripe.checkout.sessions.create.mock.calls[0] ?? [];
    expect(params?.metadata).toMatchObject({ projectRequestId: "request-1" });
    expect(params?.payment_intent_data?.metadata).toMatchObject({
      projectRequestId: "request-1",
    });
  });
});

describe("createSubscriptionRequestCheckout", () => {
  const requestCheckout = {
    customerId: "cus_1",
    uid: "client-uid",
    subscriptionRequestId: "sr_1",
    failedSubscriptionIds: [],
    planName: "Website care",
    monthlyAmount: 4900,
    autoPay: true,
    returnUrl: "https://studio.test/portal/billing?checkout=success",
  };

  const session = (overrides: Record<string, unknown>) => ({
    id: "cs_listed",
    status: "open",
    client_secret: "listed_secret",
    ui_mode: "embedded_page",
    subscription: null,
    metadata: { subscriptionRequestId: "sr_1" },
    ...overrides,
  });

  it("starts an embedded subscription Checkout at the requested price", async () => {
    const checkout =
      await gateway.createSubscriptionRequestCheckout(requestCheckout);

    expect(checkout).toEqual({
      id: "cs_test_1",
      clientSecret: "cs_test_1_secret",
    });
    const metadata = {
      uid: "client-uid",
      plan: "custom",
      planName: "Website care",
      subscriptionRequestId: "sr_1",
      autoPay: "on",
    };
    expect(stripe.checkout.sessions.create).toHaveBeenCalledWith(
      {
        mode: "subscription",
        ui_mode: "embedded_page",
        customer: "cus_1",
        client_reference_id: "client-uid",
        line_items: [
          {
            quantity: 1,
            price_data: {
              currency: "usd",
              unit_amount: 4900,
              recurring: { interval: "month" },
              tax_behavior: "exclusive",
              product_data: { name: "Website care", tax_code: "txcd_20030000" },
            },
          },
        ],
        metadata,
        subscription_data: { metadata },
        return_url: requestCheckout.returnUrl,
      },
      { idempotencyKey: "subscription-request-checkout-sr_1-1" },
    );
  });

  it("bills a catalog service on its own product", async () => {
    await gateway.createSubscriptionRequestCheckout({
      ...requestCheckout,
      plan: "care_pro",
      planName: "Care Pro",
      monthlyAmount: 7900,
    });

    const [params] = stripe.checkout.sessions.create.mock.calls[0] ?? [];
    expect(params?.metadata).toMatchObject({ plan: "care_pro" });
    expect(params?.line_items?.[0]?.price_data).toEqual({
      currency: "usd",
      unit_amount: 7900,
      recurring: { interval: "month" },
      tax_behavior: "exclusive",
      product: "studio_artemis_care_pro",
    });
  });

  it("carries the client's choice to pay each month themselves", async () => {
    await gateway.createSubscriptionRequestCheckout({
      ...requestCheckout,
      autoPay: false,
    });

    const [params] = stripe.checkout.sessions.create.mock.calls[0] ?? [];
    expect(params?.metadata).toMatchObject({ autoPay: "off" });
    expect(params?.subscription_data?.metadata).toMatchObject({
      autoPay: "off",
    });
  });

  it("replaces an open Checkout made with the other auto pay choice", async () => {
    stripe.checkout.sessions.list.mockResolvedValue({
      data: [
        session({
          id: "cs_auto",
          metadata: { subscriptionRequestId: "sr_1", autoPay: "on" },
        }),
      ],
    });

    const checkout = await gateway.createSubscriptionRequestCheckout({
      ...requestCheckout,
      autoPay: false,
    });

    expect(stripe.checkout.sessions.expire).toHaveBeenCalledWith("cs_auto");
    expect(checkout.id).toBe("cs_test_1");
    expect(stripe.checkout.sessions.create.mock.calls[0]?.[1]).toEqual({
      idempotencyKey: "subscription-request-checkout-sr_1-2",
    });
  });

  it("reports a plan on its way when the old Checkout completes before it can be replaced", async () => {
    stripe.checkout.sessions.list.mockResolvedValue({
      data: [
        session({
          id: "cs_auto",
          metadata: { subscriptionRequestId: "sr_1", autoPay: "on" },
        }),
      ],
    });
    stripe.checkout.sessions.retrieve.mockResolvedValue({
      id: "cs_auto",
      status: "complete",
    });

    await expect(
      gateway.createSubscriptionRequestCheckout({
        ...requestCheckout,
        autoPay: false,
      }),
    ).rejects.toThrow(CheckoutAlreadyCompletedError);
    expect(stripe.checkout.sessions.expire).not.toHaveBeenCalled();
    expect(stripe.checkout.sessions.create).not.toHaveBeenCalled();
  });

  it("links the plan to the project request it came from", async () => {
    await gateway.createSubscriptionRequestCheckout({
      ...requestCheckout,
      projectRequestId: "request-1",
    });

    const [params] = stripe.checkout.sessions.create.mock.calls[0] ?? [];
    expect(params?.subscription_data?.metadata).toMatchObject({
      projectRequestId: "request-1",
    });
  });

  it("adds tax with Stripe Tax when it is turned on", async () => {
    gateway = createGateway(true);

    await gateway.createSubscriptionRequestCheckout(requestCheckout);

    expect(stripe.checkout.sessions.create).toHaveBeenCalledWith(
      expect.objectContaining({
        automatic_tax: { enabled: true },
        customer_update: { address: "auto", name: "auto" },
      }),
      expect.anything(),
    );
  });

  it("reuses the open Checkout for the same request, so two tabs can't subscribe twice", async () => {
    stripe.checkout.sessions.list.mockResolvedValue({
      data: [
        session({
          id: "cs_other",
          metadata: { subscriptionRequestId: "sr_2" },
        }),
        session({ id: "cs_open", client_secret: "open_secret" }),
      ],
    });

    const checkout =
      await gateway.createSubscriptionRequestCheckout(requestCheckout);

    expect(checkout).toEqual({ id: "cs_open", clientSecret: "open_secret" });
    expect(stripe.checkout.sessions.list).toHaveBeenCalledWith({
      customer: "cus_1",
      limit: 100,
    });
    expect(stripe.checkout.sessions.create).not.toHaveBeenCalled();
  });

  it("refuses a new Checkout once one for the request has completed", async () => {
    stripe.checkout.sessions.list.mockResolvedValue({
      data: [
        session({ id: "cs_done", status: "complete", subscription: "sub_1" }),
      ],
    });

    await expect(
      gateway.createSubscriptionRequestCheckout(requestCheckout),
    ).rejects.toThrow(CheckoutAlreadyCompletedError);
    expect(stripe.checkout.sessions.create).not.toHaveBeenCalled();
  });

  it("starts the next attempt after an earlier one expired", async () => {
    stripe.checkout.sessions.list.mockResolvedValue({
      data: [session({ id: "cs_old", status: "expired" })],
    });

    await gateway.createSubscriptionRequestCheckout(requestCheckout);

    expect(stripe.checkout.sessions.create.mock.calls[0]?.[1]).toEqual({
      idempotencyKey: "subscription-request-checkout-sr_1-2",
    });
  });

  it("counts attempts across every page of the customer's Checkouts", async () => {
    stripe.checkout.sessions.list
      .mockResolvedValueOnce({
        data: [session({ id: "cs_new", status: "expired" })],
        has_more: true,
      })
      .mockResolvedValueOnce({
        data: [
          session({ id: "cs_old", status: "complete", subscription: "sub_1" }),
        ],
        has_more: false,
      });

    await expect(
      gateway.createSubscriptionRequestCheckout(requestCheckout),
    ).rejects.toThrow(CheckoutAlreadyCompletedError);
    expect(stripe.checkout.sessions.list).toHaveBeenLastCalledWith({
      customer: "cus_1",
      limit: 100,
      starting_after: "cs_new",
    });
  });

  it("lets the client retry once the first payment of a subscription failed", async () => {
    stripe.checkout.sessions.list.mockResolvedValue({
      data: [
        session({
          id: "cs_failed",
          status: "complete",
          subscription: { id: "sub_failed" },
        }),
      ],
    });

    await gateway.createSubscriptionRequestCheckout({
      ...requestCheckout,
      failedSubscriptionIds: ["sub_failed"],
    });

    expect(stripe.checkout.sessions.create).toHaveBeenCalledOnce();
  });
});

describe("createPaymentCheckout", () => {
  it("bills each service as its own coded line, never one lump sum", async () => {
    await gateway.createPaymentCheckout({
      customerId: "cus_1",
      uid: "client-uid",
      description: depositSummary,
      lineItems: [designLine, engineeringLine],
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
            unit_amount: 150000,
            tax_behavior: "exclusive",
            product_data: {
              name: "Discovery & UI/UX Design (50% deposit)",
              tax_code: "txcd_20030000",
            },
          },
        },
        {
          quantity: 1,
          price_data: {
            currency: "usd",
            unit_amount: 325000,
            tax_behavior: "exclusive",
            product_data: {
              name: "Custom Engineering & Programming (50% deposit)",
              tax_code: "txcd_20030000",
            },
          },
        },
      ],
      metadata: {
        uid: "client-uid",
        description: depositSummary,
      },
      payment_intent_data: {
        description: depositSummary,
        metadata: { uid: "client-uid" },
      },
      invoice_creation: {
        enabled: true,
        invoice_data: {
          description: depositSummary,
          metadata: { uid: "client-uid", source: "checkout" },
        },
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
      description: designLine.description,
      lineItems: [designLine],
      ...urls,
    });

    expect(stripe.checkout.sessions.create).toHaveBeenCalledWith(
      expect.objectContaining({
        metadata: {
          projectRequestId: "request-1",
          description: designLine.description,
        },
        payment_intent_data: {
          description: designLine.description,
          metadata: { projectRequestId: "request-1" },
        },
        invoice_creation: {
          enabled: true,
          invoice_data: {
            description: designLine.description,
            metadata: { projectRequestId: "request-1", source: "checkout" },
          },
        },
      }),
    );
    expect(
      stripe.checkout.sessions.create.mock.calls[0]?.[0],
    ).not.toHaveProperty("client_reference_id");
  });
});

describe("createMonthlyPlanCheckout", () => {
  const monthlyPlan = {
    customerId: "cus_1",
    uid: "client-uid",
    projectRequestId: "request-1",
    planName: "Website care",
    monthlyAmount: 8000,
    ...urls,
  } as const;

  it("bills the admin's amount monthly, before tax, with its own product", async () => {
    const link = await gateway.createMonthlyPlanCheckout(monthlyPlan);

    expect(link).toEqual({
      id: "cs_test_1",
      url: "https://checkout.stripe.com/c/pay/cs_test_1",
    });
    const metadata = {
      uid: "client-uid",
      projectRequestId: "request-1",
      plan: "custom",
      planName: "Website care",
    };
    expect(stripe.checkout.sessions.create).toHaveBeenCalledWith({
      mode: "subscription",
      customer: "cus_1",
      client_reference_id: "client-uid",
      line_items: [
        {
          quantity: 1,
          price_data: {
            currency: "usd",
            unit_amount: 8000,
            recurring: { interval: "month" },
            tax_behavior: "exclusive",
            product_data: {
              name: "Website care",
              tax_code: "txcd_20030000",
            },
          },
        },
      ],
      metadata,
      subscription_data: { metadata },
      success_url: urls.successUrl,
      cancel_url: urls.cancelUrl,
    });
  });

  it("leaves the request out for a plan set up from a client's account", async () => {
    await gateway.createMonthlyPlanCheckout({
      ...monthlyPlan,
      projectRequestId: undefined,
    });

    const [params] = stripe.checkout.sessions.create.mock.calls[0] ?? [];
    expect(params.metadata).toEqual({
      uid: "client-uid",
      plan: "custom",
      planName: "Website care",
    });
  });

  it("leaves the uid out for a client without an account", async () => {
    await gateway.createMonthlyPlanCheckout({ ...monthlyPlan, uid: null });

    const [params] = stripe.checkout.sessions.create.mock.calls[0] ?? [];
    expect(params).not.toHaveProperty("client_reference_id");
    expect(params.metadata).not.toHaveProperty("uid");
  });

  it("adds tax with Stripe Tax when it is turned on", async () => {
    gateway = createGateway(true);

    await gateway.createMonthlyPlanCheckout(monthlyPlan);

    expect(stripe.checkout.sessions.create).toHaveBeenCalledWith(
      expect.objectContaining({
        automatic_tax: { enabled: true },
        // Stripe Tax needs the address Checkout collects saved on the customer.
        customer_update: { address: "auto", name: "auto" },
      }),
    );
  });
});

describe("listPortalRequestCheckouts", () => {
  it("returns the customer's Checkouts for one portal request with their status", async () => {
    stripe.checkout.sessions.list.mockResolvedValue({
      data: [
        {
          id: "cs_open",
          status: "open",
          metadata: { paymentRequestId: "pr_1" },
        },
        {
          id: "cs_other",
          status: "open",
          metadata: { paymentRequestId: "pr_2" },
        },
        {
          id: "cs_plan",
          status: "complete",
          metadata: { subscriptionRequestId: "pr_1" },
        },
        {
          id: "cs_lapsed",
          status: "expired",
          metadata: { paymentRequestId: "pr_1" },
        },
      ],
      has_more: false,
    });

    await expect(
      gateway.listPortalRequestCheckouts("cus_1", "paymentRequestId", "pr_1"),
    ).resolves.toEqual([
      { id: "cs_open", status: "open" },
      { id: "cs_lapsed", status: "expired" },
    ]);
  });
});

describe("listProjectRequestCheckouts", () => {
  const aSession = (
    id: string,
    status: "open" | "complete" | "expired",
    projectRequestId?: string,
  ) => ({
    id,
    status,
    metadata: projectRequestId ? { projectRequestId } : {},
  });

  it("returns the customer's Checkouts for the project request with their status", async () => {
    stripe.checkout.sessions.list.mockResolvedValue({
      data: [
        aSession("cs_plan", "open", "request-1"),
        aSession("cs_other_request", "complete", "request-2"),
        aSession("cs_account_plan", "open"),
        aSession("cs_paid", "complete", "request-1"),
        aSession("cs_lapsed", "expired", "request-1"),
      ],
      has_more: false,
    });

    await expect(
      gateway.listProjectRequestCheckouts("cus_1", "request-1"),
    ).resolves.toEqual([
      { id: "cs_plan", status: "open" },
      { id: "cs_paid", status: "complete" },
      { id: "cs_lapsed", status: "expired" },
    ]);
    // Unfiltered by status, so one pass finds both open and completed ones.
    expect(stripe.checkout.sessions.list).toHaveBeenCalledWith({
      customer: "cus_1",
      limit: 100,
    });
  });

  it("reads every page of the customer's Checkouts", async () => {
    stripe.checkout.sessions.list
      .mockResolvedValueOnce({
        data: [aSession("cs_first", "open", "request-1")],
        has_more: true,
      })
      .mockResolvedValueOnce({
        data: [aSession("cs_second", "complete", "request-1")],
        has_more: false,
      });

    await expect(
      gateway.listProjectRequestCheckouts("cus_1", "request-1"),
    ).resolves.toEqual([
      { id: "cs_first", status: "open" },
      { id: "cs_second", status: "complete" },
    ]);
    expect(stripe.checkout.sessions.list).toHaveBeenLastCalledWith({
      customer: "cus_1",
      limit: 100,
      starting_after: "cs_first",
    });
  });

  it("returns nothing when no Checkout is for the request", async () => {
    stripe.checkout.sessions.list.mockResolvedValue({
      data: [aSession("cs_other_request", "open", "request-2")],
      has_more: false,
    });

    await expect(
      gateway.listProjectRequestCheckouts("cus_1", "request-1"),
    ).resolves.toEqual([]);
  });
});

describe("expireCheckout", () => {
  it("expires the Checkout", async () => {
    await gateway.expireCheckout("cs_plan");

    expect(stripe.checkout.sessions.expire).toHaveBeenCalledWith("cs_plan");
  });

  it("passes on a failed expiry", async () => {
    stripe.checkout.sessions.expire.mockRejectedValue(new Error("offline"));

    await expect(gateway.expireCheckout("cs_plan")).rejects.toThrow("offline");
  });
});

describe("setAutoPay", () => {
  it("charges the saved payment method each month when auto pay is on", async () => {
    await gateway.setAutoPay({ subscriptionId: "sub_1", autoPay: true });

    expect(stripe.subscriptions.update).toHaveBeenCalledWith("sub_1", {
      collection_method: "charge_automatically",
      metadata: { autoPay: "on" },
    });
  });

  it("emails an invoice due in 15 days, per the Terms, when auto pay is off", async () => {
    await gateway.setAutoPay({ subscriptionId: "sub_1", autoPay: false });

    expect(stripe.subscriptions.update).toHaveBeenCalledWith("sub_1", {
      collection_method: "send_invoice",
      days_until_due: 15,
      metadata: { autoPay: "off" },
    });
  });
});

const periodEnd = 1_798_761_600;

const stripeSubscription = (overrides: Record<string, unknown> = {}) => ({
  id: "sub_1",
  status: "active",
  metadata: { uid: "client-uid", plan: "care_pro" },
  cancel_at: null,
  cancel_at_period_end: false,
  items: {
    data: [
      {
        id: "si_1",
        current_period_end: periodEnd,
        price: { unit_amount: 7900, product: "studio_artemis_care_pro" },
      },
    ],
  },
  ...overrides,
});

const switchedToHosting = (currentPeriodEnd = periodEnd) =>
  stripeSubscription({
    metadata: {
      plan: "care_pro",
      hostingFrom: String(periodEnd),
      previousPlan: "care_pro",
      previousAmount: "9900",
    },
    items: {
      data: [
        {
          id: "si_1",
          current_period_end: currentPeriodEnd,
          price: {
            unit_amount: 900,
            product: "studio_artemis_website_hosting",
          },
        },
      ],
    },
  });

const monthlyPriceFor = (product: string, amount: number) => ({
  items: [
    {
      id: "si_1",
      price_data: {
        currency: "usd",
        product,
        unit_amount: amount,
        recurring: { interval: "month" },
        tax_behavior: "exclusive",
      },
    },
  ],
  proration_behavior: "none",
});

const clearedMetadata = {
  clientEndsAt: "",
  previousEnd: "",
  adsAfterEnd: "",
  hostingFrom: "",
  previousPlan: "",
  previousAmount: "",
};

const thisPeriod = {
  subscriptionId: "sub_1",
  endsOn: new Date(periodEnd * 1000),
};

describe("a confirmation left open past a renewal", () => {
  it.each(["cancelAtPeriodEnd", "switchToHosting"] as const)(
    "is refused by %s, since the client was shown another date",
    async (method) => {
      stripe.subscriptions.retrieve.mockResolvedValue(stripeSubscription());

      await expect(
        gateway[method]({
          subscriptionId: "sub_1",
          endsOn: new Date((periodEnd - 2_678_400) * 1000),
        }),
      ).rejects.toThrow(ServiceChangedError);
      expect(stripe.subscriptions.update).not.toHaveBeenCalled();
    },
  );
});

describe("cancelAtPeriodEnd", () => {
  // No proration and no refund: the client has paid for the month they're in.
  it("ends the plan when the period the client has paid for runs out", async () => {
    stripe.subscriptions.retrieve.mockResolvedValue(stripeSubscription());

    await gateway.cancelAtPeriodEnd(thisPeriod);

    expect(stripe.subscriptions.update).toHaveBeenCalledWith("sub_1", {
      cancel_at: "min_period_end",
      proration_behavior: "none",
      metadata: {
        clientEndsAt: String(periodEnd),
        previousEnd: "",
        adsAfterEnd: "",
      },
    });
  });

  it("notes what the client wants done with their ads", async () => {
    stripe.subscriptions.retrieve.mockResolvedValue(stripeSubscription());

    await gateway.cancelAtPeriodEnd({
      ...thisPeriod,
      adsAfterEnd: "pause",
    });

    expect(stripe.subscriptions.update).toHaveBeenCalledWith(
      "sub_1",
      expect.objectContaining({
        metadata: expect.objectContaining({ adsAfterEnd: "pause" }),
      }),
    );
  });

  it("brings a later end forward, remembering it", async () => {
    stripe.subscriptions.retrieve.mockResolvedValue(
      stripeSubscription({ cancel_at: periodEnd + 1_000_000 }),
    );

    await gateway.cancelAtPeriodEnd(thisPeriod);

    expect(stripe.subscriptions.update).toHaveBeenCalledWith(
      "sub_1",
      expect.objectContaining({
        metadata: expect.objectContaining({
          previousEnd: String(periodEnd + 1_000_000),
        }),
      }),
    );
  });

  const pausingAds = stripeSubscription({
    cancel_at: periodEnd,
    metadata: { clientEndsAt: String(periodEnd), adsAfterEnd: "pause" },
  });

  it("leaves a plan already ending the same way as it is", async () => {
    stripe.subscriptions.retrieve.mockResolvedValue(pausingAds);

    await gateway.cancelAtPeriodEnd({
      ...thisPeriod,
      adsAfterEnd: "pause",
    });

    expect(stripe.subscriptions.update).not.toHaveBeenCalled();
  });

  it.each([
    ["moving to hosting", switchedToHosting(), undefined],
    ["ending with another ads choice", pausingAds, "run"],
  ] as const)(
    "refuses a plan already %s instead of dropping the new choice",
    async (_case, subscription, adsAfterEnd) => {
      stripe.subscriptions.retrieve.mockResolvedValue(subscription);

      await expect(
        gateway.cancelAtPeriodEnd({
          ...thisPeriod,
          ...(adsAfterEnd && { adsAfterEnd }),
        }),
      ).rejects.toThrow(ServiceChangedError);
      expect(stripe.subscriptions.update).not.toHaveBeenCalled();
    },
  );
});

describe("switchToHosting", () => {
  it("renews Care Pro as website hosting, charging nothing now", async () => {
    stripe.subscriptions.retrieve.mockResolvedValue(stripeSubscription());

    await gateway.switchToHosting(thisPeriod);

    expect(stripe.subscriptions.update).toHaveBeenCalledWith("sub_1", {
      ...monthlyPriceFor("studio_artemis_website_hosting", 900),
      metadata: {
        hostingFrom: String(periodEnd),
        previousPlan: "care_pro",
        previousAmount: "7900",
      },
    });
  });

  it("does nothing when it is already moving", async () => {
    stripe.subscriptions.retrieve.mockResolvedValue(switchedToHosting());

    await gateway.switchToHosting(thisPeriod);

    expect(stripe.subscriptions.update).not.toHaveBeenCalled();
  });

  it("refuses a plan already ending for good", async () => {
    stripe.subscriptions.retrieve.mockResolvedValue(
      stripeSubscription({ cancel_at: periodEnd }),
    );

    await expect(gateway.switchToHosting(thisPeriod)).rejects.toThrow(
      ServiceChangedError,
    );
    expect(stripe.subscriptions.update).not.toHaveBeenCalled();
  });

  it("refuses a plan that isn't Care Pro", async () => {
    stripe.subscriptions.retrieve.mockResolvedValue(
      switchedToHosting(periodEnd + 1_000_000),
    );

    await expect(
      gateway.switchToHosting({
        subscriptionId: "sub_1",
        endsOn: new Date((periodEnd + 1_000_000) * 1000),
      }),
    ).rejects.toThrow("Care Pro");
    expect(stripe.subscriptions.update).not.toHaveBeenCalled();
  });
});

describe("undoCancellation", () => {
  it("lifts the end the client set", async () => {
    stripe.subscriptions.retrieve.mockResolvedValue(
      stripeSubscription({
        cancel_at: periodEnd,
        metadata: { clientEndsAt: String(periodEnd) },
      }),
    );

    await gateway.undoCancellation("sub_1");

    expect(stripe.subscriptions.update).toHaveBeenCalledWith("sub_1", {
      cancel_at: "",
      metadata: clearedMetadata,
    });
  });

  it("clears the period-end flag when Stripe holds the end that way", async () => {
    stripe.subscriptions.retrieve.mockResolvedValue(
      stripeSubscription({
        cancel_at: periodEnd,
        cancel_at_period_end: true,
        metadata: { clientEndsAt: String(periodEnd) },
      }),
    );

    await gateway.undoCancellation("sub_1");

    expect(stripe.subscriptions.update).toHaveBeenCalledWith("sub_1", {
      cancel_at_period_end: false,
      metadata: clearedMetadata,
    });
  });

  it("puts back a later end the studio had scheduled", async () => {
    stripe.subscriptions.retrieve.mockResolvedValue(
      stripeSubscription({
        cancel_at: periodEnd,
        metadata: {
          clientEndsAt: String(periodEnd),
          previousEnd: String(periodEnd + 1_000_000),
        },
      }),
    );

    await gateway.undoCancellation("sub_1");

    expect(stripe.subscriptions.update).toHaveBeenCalledWith("sub_1", {
      cancel_at: periodEnd + 1_000_000,
      proration_behavior: "none",
      metadata: clearedMetadata,
    });
  });

  it("goes back to Care Pro at the price the client paid", async () => {
    stripe.subscriptions.retrieve.mockResolvedValue(switchedToHosting());

    await gateway.undoCancellation("sub_1");

    expect(stripe.subscriptions.update).toHaveBeenCalledWith("sub_1", {
      ...monthlyPriceFor("studio_artemis_care_pro", 9900),
      metadata: clearedMetadata,
    });
  });

  it("does nothing when the plan isn't ending", async () => {
    stripe.subscriptions.retrieve.mockResolvedValue(stripeSubscription());

    await gateway.undoCancellation("sub_1");

    expect(stripe.subscriptions.update).not.toHaveBeenCalled();
  });

  it.each([
    ["the studio scheduled", stripeSubscription({ cancel_at: periodEnd })],
    ["already happened", stripeSubscription({ status: "canceled" })],
    ["became hosting", switchedToHosting(periodEnd + 1_000_000)],
  ])("refuses an end that %s", async (_case, subscription) => {
    stripe.subscriptions.retrieve.mockResolvedValue(subscription);

    await expect(gateway.undoCancellation("sub_1")).rejects.toThrow(
      CancellationNotReversibleError,
    );
    expect(stripe.subscriptions.update).not.toHaveBeenCalled();
  });
});

describe("syncAutoPayChoice", () => {
  const current = (overrides: Record<string, unknown>) => ({
    id: "sub_1",
    status: "active",
    collection_method: "charge_automatically",
    metadata: { autoPay: "off" },
    ...overrides,
  });

  it("applies the choice the subscription holds now", async () => {
    stripe.subscriptions.retrieve.mockResolvedValue(current({}));

    await gateway.syncAutoPayChoice("sub_1");

    expect(stripe.subscriptions.retrieve).toHaveBeenCalledWith("sub_1");
    expect(stripe.subscriptions.update).toHaveBeenCalledWith("sub_1", {
      collection_method: "send_invoice",
      days_until_due: 15,
      metadata: { autoPay: "off" },
    });
  });

  it("keeps a newer toggle that an older event doesn't know about", async () => {
    stripe.subscriptions.retrieve.mockResolvedValue(
      current({ metadata: { autoPay: "on" } }),
    );

    await gateway.syncAutoPayChoice("sub_1");

    expect(stripe.subscriptions.update).not.toHaveBeenCalled();
  });

  it.each([
    ["no choice recorded", { metadata: {} }],
    ["still waiting on its first payment", { status: "incomplete" }],
    ["already paying by invoice", { collection_method: "send_invoice" }],
  ])("leaves a plan alone when %s", async (_case, overrides) => {
    stripe.subscriptions.retrieve.mockResolvedValue(current(overrides));

    await gateway.syncAutoPayChoice("sub_1");

    expect(stripe.subscriptions.update).not.toHaveBeenCalled();
  });
});

describe("changeMonthlyPlanAmount", () => {
  it("won't overwrite the hosting price a plan is moving to", async () => {
    stripe.subscriptions.retrieve.mockResolvedValue(switchedToHosting());

    await expect(
      gateway.changeMonthlyPlanAmount({
        subscriptionId: "sub_1",
        monthlyAmount: 5000,
      }),
    ).rejects.toThrow(ServiceChangedError);
    expect(stripe.subscriptions.update).not.toHaveBeenCalled();
  });

  it("bills the new amount from the next renewal on the same product", async () => {
    await gateway.changeMonthlyPlanAmount({
      subscriptionId: "sub_1",
      monthlyAmount: 9500,
    });

    expect(stripe.subscriptions.update).toHaveBeenCalledWith(
      "sub_1",
      {
        items: [
          {
            id: "si_1",
            price_data: {
              currency: "usd",
              product: "prod_website_care",
              unit_amount: 9500,
              recurring: { interval: "month" },
              tax_behavior: "exclusive",
            },
          },
        ],
        // The client has paid for this month; the new price starts next one.
        proration_behavior: "none",
      },
      { idempotencyKey: "plan-amount-si_1-price_old-9500" },
    );
  });

  it("does nothing when the plan already has the amount, so a retry adds no price", async () => {
    // A retry after Stripe applied the change but the response was lost.
    stripe.subscriptions.retrieve.mockResolvedValue({
      metadata: {},
      id: "sub_1",
      items: {
        data: [
          {
            id: "si_1",
            price: {
              id: "price_new",
              product: "prod_website_care",
              unit_amount: 9500,
            },
          },
        ],
      },
    });

    await gateway.changeMonthlyPlanAmount({
      subscriptionId: "sub_1",
      monthlyAmount: 9500,
    });

    expect(stripe.subscriptions.update).not.toHaveBeenCalled();
  });

  it("refuses a subscription without a monthly price to change", async () => {
    stripe.subscriptions.retrieve.mockResolvedValue({
      id: "sub_1",
      items: { data: [] },
    });

    await expect(
      gateway.changeMonthlyPlanAmount({
        subscriptionId: "sub_1",
        monthlyAmount: 9500,
      }),
    ).rejects.toThrow("sub_1");
    expect(stripe.subscriptions.update).not.toHaveBeenCalled();
  });
});

describe("listCustomPlanEvents", () => {
  const stripeSubscription = (id: string, plan: string) => ({
    id,
    status: "active",
    metadata: { plan, planName: "Website care", projectRequestId: "request-1" },
    customer: "cus_1",
    billing_cycle_anchor: 1_775_000_000,
    cancel_at: null,
    items: {
      data: [
        {
          current_period_end: 1_777_600_000,
          price: {
            lookup_key: plan === "custom" ? null : plan,
            unit_amount: 8000,
            product: "prod_website_care",
          },
        },
      ],
    },
  });

  it("pages through every subscription and keeps only custom plans", async () => {
    stripe.subscriptions.list
      .mockResolvedValueOnce({
        data: [
          stripeSubscription("sub_custom_1", "custom"),
          stripeSubscription("sub_catalog", "care_pro"),
        ],
        has_more: true,
      })
      .mockResolvedValueOnce({
        data: [stripeSubscription("sub_custom_2", "custom")],
        has_more: false,
      });

    const events = await gateway.listCustomPlanEvents();

    expect(stripe.subscriptions.list).toHaveBeenNthCalledWith(1, {
      status: "all",
      limit: 100,
    });
    expect(stripe.subscriptions.list).toHaveBeenNthCalledWith(2, {
      status: "all",
      limit: 100,
      starting_after: "sub_catalog",
    });
    expect(events.map(({ subscription }) => subscription.id)).toEqual([
      "sub_custom_1",
      "sub_custom_2",
    ]);
    expect(events[0]?.subscription).toMatchObject({
      plan: "custom",
      name: "Website care",
      projectRequestId: "request-1",
    });
  });
});

describe("findCompletedCheckout", () => {
  const completed = (overrides: Record<string, unknown> = {}) => ({
    id: "cs_done",
    status: "complete",
    customer: "cus_1",
    metadata: { uid: "client-uid", subscriptionRequestId: "sr_1" },
    ...overrides,
  });
  const lookup = { sessionId: "cs_done", customerId: "cus_1" };

  it("names the request and plan a completed Checkout was for", async () => {
    stripe.checkout.sessions.retrieve.mockResolvedValue(
      completed({ subscription: "sub_1" }),
    );

    await expect(gateway.findCompletedCheckout(lookup)).resolves.toEqual({
      subscriptionRequestId: "sr_1",
      subscriptionId: "sub_1",
    });
    expect(stripe.checkout.sessions.retrieve).toHaveBeenCalledWith("cs_done");
  });

  it("reads a payment request's Checkout too", async () => {
    stripe.checkout.sessions.retrieve.mockResolvedValue(
      completed({ metadata: { paymentRequestId: "pr_1" } }),
    );

    await expect(gateway.findCompletedCheckout(lookup)).resolves.toEqual({
      paymentRequestId: "pr_1",
    });
  });

  it("finds nothing for a session id Stripe doesn't know", async () => {
    stripe.checkout.sessions.retrieve.mockRejectedValue(
      new Stripe.errors.StripeInvalidRequestError({
        type: "invalid_request_error",
        code: "resource_missing",
        message: "No such checkout.session",
      }),
    );

    await expect(gateway.findCompletedCheckout(lookup)).resolves.toBeNull();
  });

  it("lets a real outage through", async () => {
    stripe.checkout.sessions.retrieve.mockRejectedValue(new Error("timeout"));

    await expect(gateway.findCompletedCheckout(lookup)).rejects.toThrow(
      "timeout",
    );
  });

  it.each([
    ["still open", { status: "open" }],
    ["another customer's", { customer: { id: "cus_other" } }],
  ])("ignores a Checkout that is %s", async (_case, overrides) => {
    stripe.checkout.sessions.retrieve.mockResolvedValue(completed(overrides));

    await expect(gateway.findCompletedCheckout(lookup)).resolves.toBeNull();
  });
});

describe("findReceiptUrl", () => {
  it("reads the receipt of a Checkout payment's charge", async () => {
    await expect(
      gateway.findReceiptUrl({ paymentIntentId: "pi_1", invoiceId: null }),
    ).resolves.toBe("https://pay.stripe.com/receipts/ch_1");
    expect(stripe.paymentIntents.retrieve).toHaveBeenCalledWith("pi_1", {
      expand: ["latest_charge"],
    });
  });

  it("finds a plan charge's payment through its invoice", async () => {
    await gateway.findReceiptUrl({ paymentIntentId: null, invoiceId: "in_1" });

    expect(stripe.invoicePayments.list).toHaveBeenCalledWith({
      invoice: "in_1",
      status: "paid",
    });
    expect(stripe.paymentIntents.retrieve).toHaveBeenCalledWith("pi_2", {
      expand: ["latest_charge"],
    });
  });

  it("reads a charge paid on an invoice without a PaymentIntent", async () => {
    stripe.invoicePayments.list.mockResolvedValue({
      data: [{ payment: { type: "charge", charge: { id: "ch_direct" } } }],
    });

    await expect(
      gateway.findReceiptUrl({ paymentIntentId: null, invoiceId: "in_1" }),
    ).resolves.toBe("https://pay.stripe.com/receipts/ch_direct");
    expect(stripe.charges.retrieve).toHaveBeenCalledWith("ch_direct");
  });

  it("has no receipt before anything was charged", async () => {
    stripe.paymentIntents.retrieve.mockResolvedValue({
      id: "pi_1",
      latest_charge: null,
    });
    stripe.invoicePayments.list.mockResolvedValue({ data: [] });

    await expect(
      gateway.findReceiptUrl({ paymentIntentId: "pi_1", invoiceId: null }),
    ).resolves.toBeNull();
    await expect(
      gateway.findReceiptUrl({ paymentIntentId: null, invoiceId: "in_1" }),
    ).resolves.toBeNull();
    await expect(
      gateway.findReceiptUrl({ paymentIntentId: null, invoiceId: null }),
    ).resolves.toBeNull();
  });
});

describe("findPaidPayment", () => {
  const paidIntent = (overrides: Record<string, unknown> = {}) => ({
    id: "pi_1",
    status: "succeeded",
    amount_received: 150000,
    currency: "eur",
    customer: "cus_ada",
    created: 1_700_000_000,
    latest_charge: { id: "ch_1", created: 1_700_000_060, refunded: false },
    ...overrides,
  });

  const paidInvoice = (overrides: Record<string, unknown> = {}) => ({
    id: "in_1",
    status: "paid",
    amount_paid: 8560,
    currency: "usd",
    customer: { id: "cus_ada" },
    created: 1_690_000_000,
    status_transitions: { paid_at: 1_690_000_500 },
    ...overrides,
  });

  const missing = () =>
    new Stripe.errors.StripeInvalidRequestError({
      type: "invalid_request_error",
      code: "resource_missing",
      message: "No such object",
    });

  beforeEach(() => {
    stripe.paymentIntents.retrieve.mockResolvedValue(paidIntent());
    stripe.invoices.retrieve.mockResolvedValue(paidInvoice());
    stripe.invoicePayments.list.mockResolvedValue({ data: [] });
  });

  // The webhook would store it under its Checkout Session, so the linked
  // payment takes that id and a late webhook finds it there.
  it("files a Checkout payment under its session", async () => {
    stripe.checkout.sessions.list.mockResolvedValue({
      data: [{ id: "cs_1" }],
    });

    await expect(gateway.findPaidPayment("pi_1")).resolves.toEqual({
      status: "paid",
      payment: {
        paymentId: "cs_1",
        paymentIntentId: "pi_1",
        invoiceId: null,
        customerId: "cus_ada",
        amount: 150000,
        currency: "eur",
        paidAt: new Date(1_700_000_060 * 1000),
      },
    });
    expect(stripe.paymentIntents.retrieve).toHaveBeenCalledWith("pi_1", {
      expand: ["latest_charge"],
    });
    expect(stripe.checkout.sessions.list).toHaveBeenCalledWith({
      payment_intent: "pi_1",
      limit: 1,
    });
  });

  // Entering one installment's payment still claims the whole invoice, so
  // it is credited with the invoice's own total, as if the invoice was given.
  it("files a PaymentIntent that paid an invoice under the invoice, at its total", async () => {
    stripe.invoices.retrieve.mockResolvedValue(paidInvoice({ id: "in_9" }));
    stripe.invoicePayments.list.mockImplementation(
      async (params: { invoice?: string }) => ({
        data: params.invoice
          ? [{ payment: { type: "payment_intent", payment_intent: "pi_1" } }]
          : [{ invoice: "in_9" }],
      }),
    );

    await expect(gateway.findPaidPayment("pi_1")).resolves.toEqual({
      status: "paid",
      payment: {
        paymentId: "in_9",
        paymentIntentId: "pi_1",
        invoiceId: "in_9",
        customerId: "cus_ada",
        amount: 8560,
        currency: "usd",
        paidAt: new Date(1_690_000_500 * 1000),
      },
    });
    expect(stripe.invoicePayments.list).toHaveBeenCalledWith({
      payment: { type: "payment_intent", payment_intent: "pi_1" },
      limit: 1,
    });
    expect(stripe.invoices.retrieve).toHaveBeenCalledWith("in_9");
  });

  it("files a payment taken outside Checkout and invoices under itself", async () => {
    await expect(gateway.findPaidPayment("pi_1")).resolves.toMatchObject({
      payment: { paymentId: "pi_1", invoiceId: null },
    });
  });

  it("reads an invoice through the PaymentIntent that paid it", async () => {
    stripe.invoicePayments.list.mockResolvedValue({
      data: [{ payment: { type: "payment_intent", payment_intent: "pi_1" } }],
    });

    // An invoice paid in installments is credited in full, so its own
    // amount and paid date win over its first PaymentIntent's.
    await expect(gateway.findPaidPayment("in_1")).resolves.toEqual({
      status: "paid",
      payment: {
        paymentId: "in_1",
        paymentIntentId: "pi_1",
        invoiceId: "in_1",
        customerId: "cus_ada",
        amount: 8560,
        currency: "usd",
        paidAt: new Date(1_690_000_500 * 1000),
      },
    });
    expect(stripe.invoices.retrieve).toHaveBeenCalledWith("in_1");
    expect(stripe.invoicePayments.list).toHaveBeenCalledWith({
      invoice: "in_1",
      status: "paid",
    });
  });

  it("reads an invoice paid by a bare charge from the invoice", async () => {
    stripe.invoicePayments.list.mockResolvedValue({
      data: [{ payment: { type: "charge", charge: "ch_direct" } }],
    });
    stripe.charges.retrieve.mockResolvedValue({
      id: "ch_direct",
      refunded: false,
    });

    await expect(gateway.findPaidPayment("in_1")).resolves.toEqual({
      status: "paid",
      payment: {
        paymentId: "in_1",
        paymentIntentId: null,
        invoiceId: "in_1",
        customerId: "cus_ada",
        amount: 8560,
        currency: "usd",
        paidAt: new Date(1_690_000_500 * 1000),
      },
    });
  });

  it("reads a charge through its PaymentIntent", async () => {
    stripe.charges.retrieve.mockResolvedValue({
      id: "ch_1",
      payment_intent: "pi_1",
    });

    await expect(gateway.findPaidPayment("ch_1")).resolves.toMatchObject({
      payment: { paymentId: "pi_1", paymentIntentId: "pi_1" },
    });
    expect(stripe.charges.retrieve).toHaveBeenCalledWith("ch_1");
  });

  it.each([
    ["an unfinished PaymentIntent", "pi_1", "unpaid"],
    ["an open invoice", "in_1", "unpaid"],
    ["a refunded PaymentIntent", "pi_1", "refunded"],
    ["an invoice paid outside Stripe", "in_1", "no-receipt"],
    ["a charge without a PaymentIntent", "ch_1", "no-receipt"],
  ])("refuses %s", async (_case, reference, status) => {
    stripe.paymentIntents.retrieve.mockResolvedValue(
      paidIntent(
        status === "refunded"
          ? { latest_charge: { id: "ch_1", created: 1, refunded: true } }
          : { status: "requires_payment_method" },
      ),
    );
    stripe.invoices.retrieve.mockResolvedValue(
      paidInvoice(status === "unpaid" ? { status: "open" } : {}),
    );
    stripe.charges.retrieve.mockResolvedValue({
      id: "ch_1",
      payment_intent: null,
    });

    await expect(gateway.findPaidPayment(reference)).resolves.toEqual({
      status,
    });
  });

  it.each(["pi_1", "in_1", "ch_1"])(
    "finds nothing for %s when Stripe doesn't know it",
    async (reference) => {
      stripe.paymentIntents.retrieve.mockRejectedValue(missing());
      stripe.invoices.retrieve.mockRejectedValue(missing());
      stripe.charges.retrieve.mockRejectedValue(missing());

      await expect(gateway.findPaidPayment(reference)).resolves.toEqual({
        status: "missing",
      });
    },
  );

  it("lets a real outage through", async () => {
    stripe.paymentIntents.retrieve.mockRejectedValue(new Error("timeout"));

    await expect(gateway.findPaidPayment("pi_1")).rejects.toThrow("timeout");
  });
});

describe("hasPaymentMethod", () => {
  it("is true once the customer has a saved payment method", async () => {
    stripe.customers.listPaymentMethods.mockResolvedValue({
      data: [{ id: "pm_1" }],
    });

    expect(await gateway.hasPaymentMethod("cus_1")).toBe(true);
    expect(stripe.customers.listPaymentMethods).toHaveBeenCalledWith("cus_1", {
      limit: 1,
    });
  });

  it("is false for a customer with nothing saved", async () => {
    expect(await gateway.hasPaymentMethod("cus_1")).toBe(false);
  });
});

describe("listInvoices", () => {
  const paidInvoice = {
    id: "in_paid",
    number: "ARTEMIS-0002",
    status: "paid",
    total: 8560,
    currency: "usd",
    createdAt: new Date(1_775_000_000 * 1000),
    pdfUrl: "https://pay.stripe.com/invoice/in_paid/pdf",
    payUrl: null,
  };
  const openInvoice = {
    id: "in_open",
    number: "ARTEMIS-0003",
    status: "open",
    total: 8560,
    currency: "usd",
    createdAt: new Date(1_777_600_000 * 1000),
    pdfUrl: "https://pay.stripe.com/invoice/in_open/pdf",
    payUrl: "https://invoice.stripe.com/i/in_open",
  };

  it("lists finalized invoices newest first, with their PDF and pay links", async () => {
    const history = await gateway.listInvoices("cus_1");

    expect(stripe.invoices.list).toHaveBeenCalledWith({
      customer: "cus_1",
      limit: 24,
    });
    expect(history).toEqual({
      invoices: [openInvoice, paidInvoice],
      hasOlderInvoices: false,
    });
  });

  it("keeps an unpaid invoice older than the recent page", async () => {
    stripe.invoices.list.mockImplementation(async (params) =>
      params?.status === "open"
        ? {
            data: [
              {
                id: "in_old_open",
                number: "ARTEMIS-0001",
                status: "open",
                total: 8000,
                currency: "usd",
                created: 1_700_000_000,
                invoice_pdf: "https://pay.stripe.com/invoice/in_old_open/pdf",
                hosted_invoice_url: "https://invoice.stripe.com/i/in_old_open",
              },
            ],
            has_more: false,
          }
        : { data: [], has_more: true },
    );

    const history = await gateway.listInvoices("cus_1");

    expect(stripe.invoices.list).toHaveBeenCalledWith({
      customer: "cus_1",
      status: "open",
      limit: 100,
    });
    expect(history.invoices.map(({ id }) => id)).toEqual(["in_old_open"]);
    expect(history.invoices[0]?.payUrl).toBe(
      "https://invoice.stripe.com/i/in_old_open",
    );
    expect(history.hasOlderInvoices).toBe(true);
  });
});

describe("createPortalSession", () => {
  it("opens straight on the payment method form when asked", async () => {
    await gateway.createPortalSession({
      customerId: "cus_1",
      returnUrl: "https://studio.test/portal/billing",
      flow: "payment_method_update",
    });

    expect(stripe.billingPortal.sessions.create).toHaveBeenCalledWith({
      customer: "cus_1",
      return_url: "https://studio.test/portal/billing",
      flow_data: {
        type: "payment_method_update",
        after_completion: {
          type: "redirect",
          redirect: { return_url: "https://studio.test/portal/billing" },
        },
      },
    });
  });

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

  it("verifies the signature and maps the event", () => {
    const signature = realStripe.webhooks.generateTestHeaderString({
      payload,
      secret: webhookSecret,
    });

    expect(gateway.parseWebhookEvent(payload, signature)).toEqual({
      id: "evt_1",
      type: "customer.created",
      createdAt: new Date(1_775_000_000 * 1000),
      billingEvent: { kind: "ignored", reason: expect.any(String) },
    });
  });

  it("rejects a payload signed with another secret", () => {
    const signature = realStripe.webhooks.generateTestHeaderString({
      payload,
      secret: "whsec_someone_else",
    });

    expect(() => gateway.parseWebhookEvent(payload, signature)).toThrow(
      WebhookSignatureError,
    );
  });

  it("rejects a tampered payload", () => {
    const signature = realStripe.webhooks.generateTestHeaderString({
      payload,
      secret: webhookSecret,
    });

    expect(() =>
      gateway.parseWebhookEvent(payload.replace("evt_1", "evt_2"), signature),
    ).toThrow(WebhookSignatureError);
  });
});
