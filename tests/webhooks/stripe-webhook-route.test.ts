import {
  afterAll,
  beforeAll,
  beforeEach,
  describe,
  expect,
  it,
  vi,
} from "vitest";
import { POST } from "@/app/api/stripe/webhook/route";
import { getAdminFirestore } from "@/lib/firebase/admin";
import { createPaymentRequestsRepository } from "@/lib/repositories/payment-requests-repository";
import { createPaymentsRepository } from "@/lib/repositories/payments-repository";
import { createSubscriptionsRepository } from "@/lib/repositories/subscriptions-repository";
import { createUsersRepository } from "@/lib/repositories/users-repository";
import { clearFirestore } from "@/tests/support/emulator";
import {
  carePlanInvoice,
  carePlanSubscription,
  created,
  depositCheckoutSession,
  fixtureSecretKey,
  fixtureWebhookSecret,
  signedWebhookRequest,
  stripeEvent,
} from "@/tests/support/stripe-webhook-fixtures";

const db = getAdminFirestore();
const payments = createPaymentsRepository(db);
const subscriptions = createSubscriptionsRepository(db);
const users = createUsersRepository(db);
const paymentRequests = createPaymentRequestsRepository(db);

const deliver = async (payload: string) => {
  const response = await POST(signedWebhookRequest(payload));
  return { status: response.status, body: await response.json() };
};

beforeAll(() => {
  vi.stubEnv("STRIPE_SECRET_KEY", fixtureSecretKey);
  vi.stubEnv("STRIPE_WEBHOOK_SECRET", fixtureWebhookSecret);
});

afterAll(() => {
  vi.unstubAllEnvs();
});

beforeEach(clearFirestore);

describe("POST /api/stripe/webhook", () => {
  it("records a paid deposit from checkout.session.completed", async () => {
    const response = await deliver(
      stripeEvent(
        "evt_deposit",
        "checkout.session.completed",
        depositCheckoutSession(),
      ),
    );

    expect(response).toEqual({ status: 200, body: { status: "processed" } });
    expect(await payments.findById("cs_test_deposit")).toEqual({
      id: "cs_test_deposit",
      uid: "client-uid",
      checkoutSessionId: "cs_test_deposit",
      invoiceId: null,
      paymentIntentId: "pi_deposit",
      amount: 475000,
      currency: "usd",
      description: "Project deposit (50%)",
      status: "paid",
      createdAt: new Date(created * 1000),
      source: "stripe",
    });
  });

  it("marks the payment request a client paid from their portal", async () => {
    const request = await paymentRequests.create({
      uid: "client-uid",
      items: [{ description: "Homepage design", amount: 475000 }],
      amount: 475000,
      currency: "usd",
      status: "open",
      createdAt: new Date((created - 60) * 1000),
    });

    const response = await deliver(
      stripeEvent(
        "evt_request_paid",
        "checkout.session.completed",
        depositCheckoutSession({
          metadata: {
            uid: "client-uid",
            paymentRequestId: request.id,
            description: "Homepage design",
          },
        }),
      ),
    );

    expect(response).toEqual({ status: 200, body: { status: "processed" } });
    expect(await paymentRequests.findById(request.id)).toEqual({
      ...request,
      status: "paid",
      checkoutSessionId: "cs_test_deposit",
      paidAt: new Date(created * 1000),
      // What Checkout charged, tax included.
      paidAmount: 475000,
    });
    expect((await payments.findById("cs_test_deposit"))?.paymentRequestId).toBe(
      request.id,
    );
  });

  it("acknowledges a replayed event without writing again", async () => {
    const payload = stripeEvent(
      "evt_replayed",
      "checkout.session.completed",
      depositCheckoutSession(),
    );
    await deliver(payload);
    const stored = await payments.findById("cs_test_deposit");
    if (!stored) throw new Error("The first delivery wrote nothing.");
    // Changed behind the webhook's back: a replay must not overwrite it.
    await payments.save({
      ...stored,
      description: "Edited after the first delivery",
    });

    const replay = await deliver(payload);

    expect(replay).toEqual({ status: 200, body: { status: "duplicate" } });
    expect((await payments.findById("cs_test_deposit"))?.description).toBe(
      "Edited after the first delivery",
    );
    expect(await payments.listAll()).toHaveLength(1);
  });

  it("tracks a care plan through its subscription lifecycle", async () => {
    await deliver(
      stripeEvent(
        "evt_sub_created",
        "customer.subscription.created",
        carePlanSubscription(),
      ),
    );
    await deliver(
      stripeEvent(
        "evt_sub_updated",
        "customer.subscription.updated",
        carePlanSubscription({ status: "past_due" }),
      ),
    );
    expect((await subscriptions.findById("sub_care_pro"))?.status).toBe(
      "past_due",
    );

    await deliver(
      stripeEvent(
        "evt_sub_deleted",
        "customer.subscription.deleted",
        carePlanSubscription({ status: "canceled" }),
      ),
    );

    expect(await subscriptions.findById("sub_care_pro")).toEqual({
      id: "sub_care_pro",
      uid: "client-uid",
      stripeSubscriptionId: "sub_care_pro",
      plan: "care_pro",
      status: "canceled",
      currentPeriodEnd: new Date((created + 30 * 24 * 60 * 60) * 1000),
      monthlyAmount: 9900,
      autoPay: true,
      lastEventAt: new Date(created * 1000),
    });
  });

  it("records subscription invoices as payments, failed then paid", async () => {
    await deliver(
      stripeEvent(
        "evt_invoice_failed",
        "invoice.payment_failed",
        carePlanInvoice(),
      ),
    );
    expect((await payments.findById("in_care_pro_1"))?.status).toBe("failed");

    await deliver(
      stripeEvent("evt_invoice_paid", "invoice.paid", carePlanInvoice()),
    );

    expect(await payments.findById("in_care_pro_1")).toMatchObject({
      uid: "client-uid",
      invoiceId: "in_care_pro_1",
      checkoutSessionId: null,
      amount: 44900,
      description: "1 × Care Pro (at $449.00 / month)",
      status: "paid",
    });
  });

  it("attributes a dashboard invoice to the user with that Stripe customer", async () => {
    await users.save({
      id: "client-uid",
      email: "ada@example.com",
      displayName: "Ada",
      role: "client",
      stripeCustomerId: "cus_client",
      createdAt: new Date(),
    });

    await deliver(
      stripeEvent(
        "evt_one_off_invoice",
        "invoice.paid",
        carePlanInvoice({ id: "in_one_off", parent: null }),
      ),
    );

    expect((await payments.findById("in_one_off"))?.uid).toBe("client-uid");
  });

  it("acknowledges event types it does not handle", async () => {
    const response = await deliver(
      stripeEvent("evt_other", "customer.created", {
        id: "cus_1",
        object: "customer",
      }),
    );

    expect(response.status).toBe(200);
    expect(response.body.status).toBe("ignored");
  });

  it("rejects a payload signed with the wrong secret and writes nothing", async () => {
    const payload = stripeEvent(
      "evt_forged",
      "checkout.session.completed",
      depositCheckoutSession(),
    );

    const response = await POST(signedWebhookRequest(payload, "whsec_forged"));

    expect(response.status).toBe(400);
    expect(await payments.listAll()).toEqual([]);
  });

  it("rejects a request without a signature", async () => {
    const response = await POST(
      new Request("http://localhost:3000/api/stripe/webhook", {
        method: "POST",
        body: "{}",
      }),
    );

    expect(response.status).toBe(400);
  });

  // An admin linked these historical payments, so they sit under the ids
  // the webhook uses. A late event must find them and change nothing.
  describe("payments the studio linked to Stripe", () => {
    const linked = {
      uid: "client-uid",
      projectRequestId: "req_1",
      checkoutSessionId: null,
      amount: 475000,
      currency: "usd",
      description: "Bank transfer",
      note: "Bank transfer",
      status: "paid",
      createdAt: new Date("2024-03-05T00:00:00.000Z"),
      source: "manual",
    } as const;

    it.each([
      [
        "checkout.session.completed",
        depositCheckoutSession(),
        {
          ...linked,
          id: "cs_test_deposit",
          invoiceId: null,
          paymentIntentId: "pi_deposit",
          stripeReference: "pi_deposit",
        },
      ],
      [
        "invoice.paid",
        carePlanInvoice(),
        {
          ...linked,
          id: "in_care_pro_1",
          invoiceId: "in_care_pro_1",
          paymentIntentId: null,
          stripeReference: "in_care_pro_1",
        },
      ],
    ])(
      "leaves the studio's record alone on %s, without a duplicate",
      async (type, object, recorded) => {
        await payments.save(recorded);

        const response = await deliver(stripeEvent("evt_late", type, object));

        expect(response.body).toMatchObject({ status: "ignored" });
        expect(await payments.listAll()).toEqual([recorded]);
      },
    );
  });
});
