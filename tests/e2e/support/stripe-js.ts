import type { Page } from "@playwright/test";

// Stripe.js is replaced by a stub that mounts a marker showing the client
// secret, so a test proves the session reached the embedded form without the
// network. The no-op methods are the ones the React wrapper checks to accept
// it.
const stripeJsStub = `
  const noop = () => {};
  window.Stripe = () => ({
    _registerWrapper: noop,
    registerAppInfo: noop,
    elements: noop,
    createToken: noop,
    createPaymentMethod: noop,
    confirmCardPayment: noop,
    createEmbeddedCheckoutPage: async ({ clientSecret }) => ({
      mount: (element) => {
        element.innerHTML =
          "<p data-testid='stripe-checkout'>" + clientSecret + "</p>";
      },
      unmount: noop,
      destroy: noop,
    }),
  });
`;

export const stubStripeJs = (page: Page) =>
  page.route("https://js.stripe.com/**", (route) =>
    route.fulfill({ contentType: "text/javascript", body: stripeJsStub }),
  );

// The client secrets the fake Stripe server hands out.
export const fakeClientSecret = /^cs_test_e2e_\d+_secret_e2e$/;
