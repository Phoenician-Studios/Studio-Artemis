// A stand-in for api.stripe.com during Playwright runs, so the admin flow
// creates "Checkout links" without a Stripe account or network access. It
// answers only the calls the app makes when an admin requests a payment.
import { createServer } from "node:http";

const port = Number(process.env.FAKE_STRIPE_PORT ?? 12111);
let nextId = 1;

const respond = (response, status, body) => {
  response.writeHead(status, { "Content-Type": "application/json" });
  response.end(JSON.stringify(body));
};

const routes = {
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
    };
  },
};

createServer((request, response) => {
  const path = new URL(request.url ?? "/", "http://localhost").pathname;
  const route = routes[`${request.method} ${path}`];
  // Drain the form-encoded body; the stand-in doesn't need it.
  request.resume();
  request.on("end", () => {
    if (route) return respond(response, 200, route());
    if (path === "/health") return respond(response, 200, { ok: true });
    respond(response, 404, {
      error: { type: "invalid_request_error", message: `No fake for ${path}` },
    });
  });
}).listen(port, "127.0.0.1");
