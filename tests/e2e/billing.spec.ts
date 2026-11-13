import { expect, test } from "@playwright/test";
import { newAccount, signUp } from "./support/accounts";
import { stripeStandInTag } from "./support/stripe-stand-in";

// Stripe calls go to the stand-in started by playwright.config.ts. Stripe.js
// is replaced by a stub that mounts a marker showing the client secret, so
// the test proves the session reached the embedded form without the network.
// The no-op methods are the ones the React wrapper checks to accept it.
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

test(
  "subscribing to a plan opens embedded Stripe Checkout",
  { tag: stripeStandInTag },
  async ({ page }) => {
    await page.route("https://js.stripe.com/**", (route) =>
      route.fulfill({ contentType: "text/javascript", body: stripeJsStub }),
    );
    await signUp(page, newAccount());
    await expect(page).toHaveURL("/portal");

    await page.goto("/portal/billing");
    await expect(page.getByText("Test mode")).toBeVisible();
    await page
      .getByRole("button", { name: "Subscribe to Care Essential" })
      .click();

    const dialog = page.getByRole("dialog", {
      name: "Subscribe to Care Essential",
    });
    await expect(dialog.getByTestId("stripe-checkout")).toHaveText(
      /^cs_test_e2e_\d+_secret_e2e$/,
    );
    await expect(page).toHaveURL("/portal/billing");
  },
);
