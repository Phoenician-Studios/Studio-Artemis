// A stand-in for api.stripe.com during Playwright runs, so admin payment
// links, plan and payment request Checkout, invoices and the Customer Portal
// work without a Stripe account or network access. It answers only the calls
// those flows make.
import { createServer } from "node:http";

const port = Number(process.env.FAKE_STRIPE_PORT ?? 12111);
let nextId = 1;

const respond = (response, status, body) => {
  response.writeHead(status, { "Content-Type": "application/json" });
  response.end(JSON.stringify(body));
};

const list = (data) => ({ object: "list", data, has_more: false });

// `lookup_keys[0]=care_essential&lookup_keys[1]=...` -> ["care_essential", ...]
const lookupKeysIn = (searchParams) =>
  [...searchParams.entries()]
    .filter(([name]) => name.startsWith("lookup_keys["))
    .map(([, value]) => value);

// Every billed e2e client sees the same invoice, so specs can find it by number.
const e2eInvoice = {
  id: "in_e2e_1",
  object: "invoice",
  number: "E2E-0001",
  status: "paid",
  total: 8000,
  currency: "usd",
  created: 1_793_491_200,
  invoice_pdf: "https://pay.stripe.com/invoice/in_e2e_1/pdf",
  hosted_invoice_url: "https://invoice.stripe.com/i/in_e2e_1",
};

const routes = {
  "GET /v1/prices": (url) =>
    list(
      lookupKeysIn(url.searchParams).map((lookupKey) => ({
        id: `price_e2e_${lookupKey}`,
        object: "price",
        lookup_key: lookupKey,
      })),
    ),
  // No earlier Checkout to reuse (plans) or that already paid (payment
  // requests), so Checkout always creates a session, and a deleted project
  // has no open one to expire or completed one to keep it.
  "GET /v1/checkout/sessions": () => list([]),
  "POST /v1/customers": () => ({
    id: `cus_e2e_${nextId++}`,
    object: "customer",
  }),
  "GET /v1/invoices": () => list([e2eInvoice]),
  // Nothing to backfill: e2e plans are seeded straight into Firestore.
  "GET /v1/subscriptions": () => list([]),
  // Echoes the requested flow in the URL, so a spec can see the deep link.
  "POST /v1/billing_portal/sessions": (url, body) => {
    const flow = body.get("flow_data[type]");
    const query = flow ? `?${new URLSearchParams({ flow })}` : "";
    return {
      id: `bps_e2e_${nextId++}`,
      object: "billing_portal.session",
      url: `https://billing.stripe.com/p/session/e2e${query}`,
    };
  },
  "POST /v1/checkout/sessions": () => {
    const id = `cs_test_e2e_${nextId++}`;
    return {
      id,
      object: "checkout.session",
      url: `https://checkout.stripe.com/c/pay/${id}`,
      client_secret: `${id}_secret_e2e`,
    };
  },
};

const oneMonthInSeconds = 30 * 24 * 60 * 60;

// Specs that cancel a plan put its period end in the id, since the app checks
// the date the client was shown.
const periodEndOf = (id) => {
  const [, seconds] = /__(\d+)$/.exec(id) ?? [];
  return seconds
    ? Number(seconds)
    : Math.floor(Date.now() / 1000) + oneMonthInSeconds;
};

// Every subscription runs, with one item on one product: enough to change its
// price, or to cancel it. Nothing is remembered between calls.
const fakeSubscription = (id) => ({
  id,
  object: "subscription",
  status: "active",
  metadata: {},
  cancel_at: null,
  cancel_at_period_end: false,
  items: {
    object: "list",
    data: [
      {
        id: `si_${id}`,
        current_period_end: periodEndOf(id),
        price: { id: `price_${id}`, product: "prod_e2e_custom" },
      },
    ],
  },
});

// Routes with an id in the path, matched after the exact ones.
const subscriptionPath = /^\/v1\/subscriptions\/([^/]+)$/;
const customerPaymentMethodsPath = /^\/v1\/customers\/[^/]+\/payment_methods$/;
const paymentIntentPath = /^\/v1\/payment_intents\/([^/]+)$/;
// e2e specs name the client and the plan request in the session id, so the
// fake can answer as a finished Checkout on that client's customer.
const completedCheckoutPath =
  /^\/v1\/checkout\/sessions\/(cs_e2e__(\w+?)__(\w+))$/;

const fakeCompletedCheckout = ([, id, uid, subscriptionRequestId]) => ({
  id,
  object: "checkout.session",
  status: "complete",
  customer: `cus_e2e_${uid}`,
  metadata: { uid, subscriptionRequestId },
});

// Every e2e payment has gone through, so each has a receipt.
const fakePaymentIntent = (id) => ({
  id,
  object: "payment_intent",
  latest_charge: {
    id: `ch_${id}`,
    object: "charge",
    receipt_url: `https://pay.stripe.com/receipts/e2e/${id}`,
  },
});

const expireCheckoutPath = /^\/v1\/checkout\/sessions\/([^/]+)\/expire$/;

const fakeExpiredCheckout = (id) => ({
  id,
  object: "checkout.session",
  status: "expired",
});

const routeWithId = (method, path) => {
  // Deleting a project expires its open Checkouts. The list above is always
  // empty, but answer anyway so a spec that lists one doesn't hit a 404.
  const expiredCheckoutId = expireCheckoutPath.exec(path)?.[1];
  if (method === "POST" && expiredCheckoutId) {
    return () => fakeExpiredCheckout(expiredCheckoutId);
  }
  // Every e2e customer has a saved card, so the billing page offers Update.
  if (method === "GET" && customerPaymentMethodsPath.test(path)) {
    return () => list([{ id: "pm_e2e_card", object: "payment_method" }]);
  }
  const completedCheckout = completedCheckoutPath.exec(path);
  if (method === "GET" && completedCheckout) {
    return () => fakeCompletedCheckout(completedCheckout);
  }
  const paymentIntentId = paymentIntentPath.exec(path)?.[1];
  if (method === "GET" && paymentIntentId) {
    return () => fakePaymentIntent(paymentIntentId);
  }
  const subscriptionId = subscriptionPath.exec(path)?.[1];
  if (!subscriptionId) return undefined;
  if (method === "GET" || method === "POST") {
    return () => fakeSubscription(subscriptionId);
  }
  return undefined;
};

createServer((request, response) => {
  const url = new URL(request.url ?? "/", "http://localhost");
  const path = url.pathname;
  const route =
    routes[`${request.method} ${path}`] ?? routeWithId(request.method, path);
  // The SDK sends form-encoded bodies.
  let rawBody = "";
  request.setEncoding("utf8");
  request.on("data", (chunk) => {
    rawBody += chunk;
  });
  request.on("end", () => {
    const body = new URLSearchParams(rawBody);
    if (route) return respond(response, 200, route(url, body));
    if (path === "/health") return respond(response, 200, { ok: true });
    respond(response, 404, {
      error: { type: "invalid_request_error", message: `No fake for ${path}` },
    });
  });
}).listen(port, "127.0.0.1");
