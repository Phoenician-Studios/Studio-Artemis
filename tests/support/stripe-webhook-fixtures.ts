import Stripe from "stripe";

// Signed the way Stripe signs deliveries, with no network calls.
export const fixtureWebhookSecret = "whsec_fixture_secret";
export const fixtureSecretKey = "sk_test_fixture_key";

const signer = new Stripe(fixtureSecretKey);

type FixtureObject = Record<string, unknown>;

export const created = 1_775_000_000;

export const stripeEvent = (id: string, type: string, object: FixtureObject) =>
  JSON.stringify({
    id,
    object: "event",
    api_version: "2026-10-28.endive",
    created,
    type,
    data: { object },
  });

export const signedWebhookRequest = (
  payload: string,
  secret = fixtureWebhookSecret,
) =>
  new Request("http://localhost:3000/api/stripe/webhook", {
    method: "POST",
    headers: {
      "content-type": "application/json",
      "stripe-signature": signer.webhooks.generateTestHeaderString({
        payload,
        secret,
      }),
    },
    body: payload,
  });

export const depositCheckoutSession = (
  overrides: FixtureObject = {},
): FixtureObject => ({
  id: "cs_test_deposit",
  object: "checkout.session",
  mode: "payment",
  payment_status: "paid",
  payment_intent: "pi_deposit",
  amount_total: 475000,
  currency: "usd",
  metadata: { uid: "client-uid", description: "Project deposit (50%)" },
  client_reference_id: "client-uid",
  customer: "cus_client",
  created,
  ...overrides,
});

export const carePlanSubscription = (
  overrides: FixtureObject = {},
): FixtureObject => ({
  id: "sub_care_pro",
  object: "subscription",
  status: "active",
  metadata: { uid: "client-uid", plan: "care_pro" },
  customer: "cus_client",
  billing_cycle_anchor: created,
  collection_method: "charge_automatically",
  cancel_at: null,
  items: {
    object: "list",
    data: [
      {
        id: "si_1",
        current_period_end: created + 30 * 24 * 60 * 60,
        price: {
          id: "price_care_pro",
          lookup_key: "care_pro",
          unit_amount: 9900,
          product: "studio_artemis_care_pro",
        },
      },
    ],
  },
  ...overrides,
});

export const carePlanInvoice = (
  overrides: FixtureObject = {},
): FixtureObject => ({
  id: "in_care_pro_1",
  object: "invoice",
  amount_due: 44900,
  currency: "usd",
  description: null,
  number: "ARTEMIS-0001",
  created,
  customer: "cus_client",
  metadata: {},
  parent: {
    type: "subscription_details",
    subscription_details: {
      subscription: "sub_care_pro",
      metadata: { uid: "client-uid", plan: "care_pro" },
    },
  },
  lines: {
    object: "list",
    data: [{ description: "1 × Care Pro (at $449.00 / month)" }],
  },
  ...overrides,
});
