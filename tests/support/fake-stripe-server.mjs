// A stand-in for api.stripe.com during Playwright runs, so admin payment
// links and plan Checkout work without a Stripe account or network access. It
// answers only the calls those two flows make.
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

const routes = {
  "GET /v1/prices": (url) =>
    list(
      lookupKeysIn(url.searchParams).map((lookupKey) => ({
        id: `price_e2e_${lookupKey}`,
        object: "price",
        lookup_key: lookupKey,
      })),
    ),
  // No open Checkout to reuse, so plan Checkout always creates a session.
  "GET /v1/checkout/sessions": () => list([]),
  "POST /v1/customers": () => ({
    id: `cus_e2e_${nextId++}`,
    object: "customer",
  }),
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

createServer((request, response) => {
  const url = new URL(request.url ?? "/", "http://localhost");
  const path = url.pathname;
  const route = routes[`${request.method} ${path}`];
  // Drain the form-encoded body; the stand-in doesn't need it.
  request.resume();
  request.on("end", () => {
    if (route) return respond(response, 200, route(url));
    if (path === "/health") return respond(response, 200, { ok: true });
    respond(response, 404, {
      error: { type: "invalid_request_error", message: `No fake for ${path}` },
    });
  });
}).listen(port, "127.0.0.1");
