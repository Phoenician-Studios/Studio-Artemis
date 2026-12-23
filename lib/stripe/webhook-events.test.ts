import { describe, expect, it } from "vitest";
import {
  billingEventFromCheckoutSession,
  billingEventFromInvoice,
  billingEventFromSubscription,
  clientCancellationMetadata,
  hostingSwitchMetadata,
  type CheckoutSessionFields,
  type InvoiceFields,
  type SubscriptionFields,
} from "@/lib/stripe/webhook-events";

const created = 1_775_000_000;
const createdAt = new Date(created * 1000);

const checkoutSession = (
  overrides: Partial<CheckoutSessionFields> = {},
): CheckoutSessionFields => ({
  id: "cs_test_deposit",
  mode: "payment",
  payment_status: "paid",
  payment_intent: "pi_123",
  amount_total: 475000,
  currency: "usd",
  metadata: { uid: "client-uid", description: "Project deposit (50%)" },
  client_reference_id: "client-uid",
  customer: "cus_123",
  created,
  ...overrides,
});

const invoice = (overrides: Partial<InvoiceFields> = {}): InvoiceFields => ({
  id: "in_123",
  amount_due: 44900,
  currency: "usd",
  description: null,
  number: "ARTEMIS-0001",
  created,
  customer: "cus_123",
  metadata: {},
  parent: { subscription_details: { metadata: { uid: "client-uid" } } },
  lines: { data: [{ description: "1 × Care Pro (at $449.00 / month)" }] },
  ...overrides,
});

const subscription = (
  overrides: Partial<SubscriptionFields> = {},
): SubscriptionFields => ({
  id: "sub_123",
  status: "active",
  metadata: { uid: "client-uid", plan: "care_pro" },
  customer: "cus_123",
  billing_cycle_anchor: created,
  cancel_at: null,
  collection_method: "charge_automatically",
  items: {
    data: [
      {
        current_period_end: created,
        price: {
          lookup_key: "care_pro",
          unit_amount: 9900,
          product: "studio_artemis_care_pro",
        },
      },
    ],
  },
  ...overrides,
});

describe("billingEventFromCheckoutSession", () => {
  it("records a paid one-time Checkout as a paid payment", () => {
    expect(billingEventFromCheckoutSession(checkoutSession())).toEqual({
      kind: "payment",
      owner: { uid: "client-uid", customerId: "cus_123" },
      payment: {
        id: "cs_test_deposit",
        checkoutSessionId: "cs_test_deposit",
        invoiceId: null,
        paymentIntentId: "pi_123",
        amount: 475000,
        currency: "usd",
        description: "Project deposit (50%)",
        status: "paid",
        createdAt,
        source: "stripe",
      },
    });
  });

  it("keeps a delayed payment method pending until Stripe confirms it", () => {
    const event = billingEventFromCheckoutSession(
      checkoutSession({ payment_status: "unpaid" }),
    );

    expect(event.kind === "payment" && event.payment.status).toBe("pending");
  });

  it("marks the payment failed when Stripe reports the async payment failed", () => {
    const event = billingEventFromCheckoutSession(
      checkoutSession({ payment_status: "unpaid" }),
      "failed",
    );

    expect(event.kind === "payment" && event.payment.status).toBe("failed");
  });

  it("falls back to metadata for the uid and a generic description", () => {
    const event = billingEventFromCheckoutSession(
      checkoutSession({ client_reference_id: null, metadata: { uid: "meta" } }),
    );

    expect(event.kind === "payment" && event.owner.uid).toBe("meta");
    expect(event.kind === "payment" && event.payment.description).toBe(
      "Payment",
    );
  });

  it("links the payment to the project request it was requested for", () => {
    const event = billingEventFromCheckoutSession(
      checkoutSession({
        client_reference_id: null,
        metadata: { projectRequestId: "request-1", description: "Deposit" },
      }),
    );

    expect(event.kind === "payment" && event.owner.uid).toBeNull();
    expect(event.kind === "payment" && event.payment.projectRequestId).toBe(
      "request-1",
    );
  });

  it("links the payment to the payment request the client paid", () => {
    const event = billingEventFromCheckoutSession(
      checkoutSession({
        metadata: {
          uid: "client-uid",
          paymentRequestId: "pr_1",
          description: "Homepage design and 1 more service",
        },
      }),
    );

    expect(event.kind === "payment" && event.payment.paymentRequestId).toBe(
      "pr_1",
    );
  });

  it("leaves subscription Checkouts to the subscription events", () => {
    expect(
      billingEventFromCheckoutSession(
        checkoutSession({ mode: "subscription" }),
      ),
    ).toEqual({ kind: "ignored", reason: expect.any(String) });
  });
});

describe("billingEventFromInvoice", () => {
  it("records a paid subscription invoice", () => {
    expect(billingEventFromInvoice(invoice(), "paid")).toEqual({
      kind: "payment",
      owner: { uid: "client-uid", customerId: "cus_123" },
      payment: {
        id: "in_123",
        checkoutSessionId: null,
        invoiceId: "in_123",
        paymentIntentId: null,
        amount: 44900,
        currency: "usd",
        description: "1 × Care Pro (at $449.00 / month)",
        status: "paid",
        createdAt,
        source: "stripe",
      },
    });
  });

  it("records a failed invoice payment", () => {
    const event = billingEventFromInvoice(invoice(), "failed");

    expect(event.kind === "payment" && event.payment.status).toBe("failed");
  });

  it("prefers the invoice description and falls back to its number", () => {
    const described = billingEventFromInvoice(
      invoice({ description: "Website build, milestone 2" }),
      "paid",
    );
    const bare = billingEventFromInvoice(
      invoice({ lines: { data: [] } }),
      "paid",
    );

    expect(described.kind === "payment" && described.payment.description).toBe(
      "Website build, milestone 2",
    );
    expect(bare.kind === "payment" && bare.payment.description).toBe(
      "Invoice ARTEMIS-0001",
    );
  });

  it("links a custom plan's invoice to the project request it was set up from", () => {
    const event = billingEventFromInvoice(
      invoice({
        parent: {
          subscription_details: {
            metadata: { plan: "custom", projectRequestId: "request-1" },
          },
        },
      }),
      "paid",
    );

    expect(event.kind === "payment" && event.owner.uid).toBeNull();
    expect(event.kind === "payment" && event.payment.projectRequestId).toBe(
      "request-1",
    );
  });

  it("ignores the invoice Checkout issues for a one-time payment, which its session already records", () => {
    const event = billingEventFromInvoice(
      invoice({
        parent: null,
        metadata: { uid: "client-uid", source: "checkout" },
      }),
      "paid",
    );

    expect(event.kind).toBe("ignored");
  });

  it("leaves the uid unknown on a one-off invoice without metadata", () => {
    const event = billingEventFromInvoice(invoice({ parent: null }), "paid");

    expect(event.kind === "payment" && event.owner).toEqual({
      uid: null,
      customerId: "cus_123",
    });
  });
});

describe("billingEventFromSubscription", () => {
  it("maps the plan from the monthly price's lookup key", () => {
    expect(billingEventFromSubscription(subscription())).toEqual({
      kind: "subscription",
      owner: { uid: "client-uid", customerId: "cus_123" },
      subscription: {
        id: "sub_123",
        stripeSubscriptionId: "sub_123",
        plan: "care_pro",
        status: "active",
        currentPeriodEnd: createdAt,
        monthlyAmount: 9900,
        autoPay: true,
      },
      billingCycle: { anchor: createdAt, cancelAt: null },
    });
  });

  it("records auto pay as off while Stripe emails invoices instead", () => {
    const event = billingEventFromSubscription(
      subscription({ collection_method: "send_invoice" }),
    );

    expect(event.kind === "subscription" && event.subscription.autoPay).toBe(
      false,
    );
  });

  it("carries the client's auto pay choice from metadata", () => {
    const optedOut = billingEventFromSubscription(
      subscription({
        metadata: { uid: "client-uid", plan: "care_pro", autoPay: "off" },
      }),
    );
    const optedIn = billingEventFromSubscription(
      subscription({
        metadata: { uid: "client-uid", plan: "care_pro", autoPay: "on" },
      }),
    );

    expect(optedOut.kind === "subscription" && optedOut.autoPayChoice).toBe(
      false,
    );
    expect(optedIn.kind === "subscription" && optedIn.autoPayChoice).toBe(true);
  });

  it("leaves the auto pay choice off a plan started before clients could choose", () => {
    expect(billingEventFromSubscription(subscription())).not.toHaveProperty(
      "autoPayChoice",
    );
  });

  it("records the amount Stripe charges, not today's catalog price", () => {
    const event = billingEventFromSubscription(
      subscription({
        items: {
          data: [
            {
              current_period_end: created,
              price: {
                lookup_key: null,
                unit_amount: 44900,
                product: "studio_artemis_care_pro",
              },
            },
          ],
        },
      }),
    );

    expect(
      event.kind === "subscription" && event.subscription.monthlyAmount,
    ).toBe(44900);
  });

  it("carries a scheduled cancellation", () => {
    const event = billingEventFromSubscription(
      subscription({ cancel_at: created }),
    );

    expect(
      event.kind === "subscription" && event.billingCycle.cancelAt,
    ).toEqual(createdAt);
  });

  it("stores when a canceled plan ends, so the portal can show it", () => {
    const event = billingEventFromSubscription(
      subscription({ cancel_at: created }),
    );

    expect(
      event.kind === "subscription" && event.subscription.cancelAt,
    ).toEqual(createdAt);
  });

  it("stores no end on a plan that renews", () => {
    const event = billingEventFromSubscription(subscription());

    expect(
      event.kind === "subscription" && event.subscription,
    ).not.toHaveProperty("cancelAt");
  });

  it("carries Stripe's status through unchanged", () => {
    const event = billingEventFromSubscription(
      subscription({ status: "past_due" }),
    );

    expect(event.kind === "subscription" && event.subscription.status).toBe(
      "past_due",
    );
  });

  it("keeps the plan from metadata after the seed moved its lookup key to a new price", () => {
    const event = billingEventFromSubscription(
      subscription({
        items: {
          data: [
            {
              current_period_end: created,
              price: {
                lookup_key: null,
                unit_amount: 9900,
                product: "prod_retired",
              },
            },
          ],
        },
      }),
    );

    expect(event.kind === "subscription" && event.subscription).toMatchObject({
      plan: "care_pro",
      currentPeriodEnd: createdAt,
    });
  });

  it("follows a plan change made in the Customer Portal over the original metadata", () => {
    const event = billingEventFromSubscription(
      subscription({ metadata: { uid: "client-uid", plan: "care_essential" } }),
    );

    expect(event.kind === "subscription" && event.subscription.plan).toBe(
      "care_pro",
    );
  });

  it("follows a Portal plan change after the seed moved the lookup key", () => {
    const event = billingEventFromSubscription(
      subscription({
        metadata: { uid: "client-uid", plan: "care_essential" },
        items: {
          data: [
            {
              current_period_end: created,
              price: {
                lookup_key: null,
                unit_amount: 9900,
                product: { id: "studio_artemis_care_pro" },
              },
            },
          ],
        },
      }),
    );

    expect(event.kind === "subscription" && event.subscription.plan).toBe(
      "care_pro",
    );
  });

  it("ignores a subscription that is not one of the catalog plans", () => {
    const event = billingEventFromSubscription(
      subscription({
        metadata: {},
        items: {
          data: [
            {
              current_period_end: created,
              price: {
                lookup_key: "other",
                unit_amount: 100,
                product: "prod_other",
              },
            },
          ],
        },
      }),
    );

    expect(event).toEqual({ kind: "ignored", reason: expect.any(String) });
  });

  it("records a custom plan with the name and amount the admin set", () => {
    const event = billingEventFromSubscription(
      subscription({
        metadata: {
          uid: "client-uid",
          plan: "custom",
          planName: "Website care",
          projectRequestId: "request-1",
        },
        items: {
          data: [
            {
              current_period_end: created,
              price: {
                lookup_key: null,
                unit_amount: 8000,
                product: "prod_website_care",
              },
            },
          ],
        },
      }),
    );

    expect(event.kind === "subscription" && event.subscription).toEqual({
      id: "sub_123",
      stripeSubscriptionId: "sub_123",
      plan: "custom",
      name: "Website care",
      projectRequestId: "request-1",
      status: "active",
      currentPeriodEnd: createdAt,
      monthlyAmount: 8000,
      autoPay: true,
    });
  });

  it("carries the subscription request a custom plan fulfils", () => {
    const event = billingEventFromSubscription(
      subscription({
        metadata: {
          uid: "client-uid",
          plan: "custom",
          planName: "Website care",
          subscriptionRequestId: "sr_1",
        },
        items: {
          data: [
            {
              current_period_end: created,
              price: {
                lookup_key: null,
                unit_amount: 8000,
                product: "prod_website_care",
              },
            },
          ],
        },
      }),
    );

    expect(event.kind === "subscription" && event.subscriptionRequestId).toBe(
      "sr_1",
    );
  });

  it("carries the request and project a catalog service was set up from", () => {
    const event = billingEventFromSubscription(
      subscription({
        metadata: {
          uid: "client-uid",
          plan: "care_pro",
          planName: "Care Pro",
          projectRequestId: "request-1",
          subscriptionRequestId: "sr_1",
        },
      }),
    );

    expect(event).toMatchObject({
      kind: "subscription",
      subscriptionRequestId: "sr_1",
      subscription: { plan: "care_pro", projectRequestId: "request-1" },
    });
  });

  it("tells a client's cancellation from an end the studio scheduled", () => {
    const canceled = billingEventFromSubscription(
      subscription({
        cancel_at: created,
        metadata: {
          uid: "client-uid",
          plan: "care_pro",
          ...clientCancellationMetadata({
            endsAt: created,
            adsAfterEnd: "pause",
          }),
        },
      }),
    );
    // Metadata left from an earlier cancellation the studio lifted.
    const scheduled = billingEventFromSubscription(
      subscription({
        cancel_at: created + 1_000_000,
        metadata: {
          uid: "client-uid",
          plan: "care_pro",
          ...clientCancellationMetadata({
            endsAt: created,
            adsAfterEnd: "pause",
          }),
        },
      }),
    );

    expect(canceled).toMatchObject({
      subscription: { canceledByClient: true, adsAfterEnd: "pause" },
    });
    expect(scheduled).not.toHaveProperty("subscription.canceledByClient");
    expect(scheduled).not.toHaveProperty("subscription.adsAfterEnd");
  });

  describe("after a client moves from Care Pro to hosting", () => {
    const onHosting = (currentPeriodEnd: number) =>
      billingEventFromSubscription(
        subscription({
          metadata: {
            uid: "client-uid",
            plan: "care_pro",
            ...hostingSwitchMetadata({
              from: created,
              previousPlan: "care_pro",
              previousAmount: 7900,
            }),
          },
          items: {
            data: [
              {
                current_period_end: currentPeriodEnd,
                price: {
                  lookup_key: null,
                  unit_amount: 900,
                  product: "studio_artemis_website_hosting",
                },
              },
            ],
          },
        }),
      );

    it("still records Care Pro for the month they paid for", () => {
      expect(onHosting(created)).toMatchObject({
        subscription: {
          plan: "care_pro",
          monthlyAmount: 7900,
          hostingFrom: createdAt,
          hostingAmount: 900,
        },
      });
    });

    it("records hosting once the next month starts", () => {
      const event = onHosting(created + 2_678_400);

      expect(event).toMatchObject({
        subscription: {
          plan: "website_hosting",
          monthlyAmount: 900,
          movedToHostingAt: createdAt,
        },
      });
      expect(event).not.toHaveProperty("subscription.hostingFrom");
    });
  });

  it("leaves the subscription request off a plan bought without one", () => {
    const event = billingEventFromSubscription(subscription());

    expect(event).not.toHaveProperty("subscriptionRequestId");
  });

  it("ignores a status this app does not know yet", () => {
    const event = billingEventFromSubscription(
      subscription({ status: "some_future_status" }),
    );

    expect(event.kind).toBe("ignored");
  });
});
