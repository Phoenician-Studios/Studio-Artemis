import { expect, test } from "@playwright/test";
import { newAccount, signUp } from "./support/accounts";

// Stripe calls go to the stand-in started by playwright.config.ts. Its
// Checkout URLs point at checkout.stripe.com, which the test intercepts.
test("subscribing to a plan sends the client to Stripe Checkout", async ({
  page,
}) => {
  await page.route("https://checkout.stripe.com/**", (route) =>
    route.fulfill({
      contentType: "text/html",
      body: "<h1>Stripe Checkout</h1>",
    }),
  );
  await signUp(page, newAccount());
  await expect(page).toHaveURL("/portal");

  await page.goto("/portal/billing");
  await expect(page.getByText("Test mode")).toBeVisible();
  await page
    .getByRole("button", { name: "Subscribe to Care Essential" })
    .click();

  await expect(page).toHaveURL(
    /^https:\/\/checkout\.stripe\.com\/c\/pay\/cs_test_e2e_\d+$/,
  );
});
