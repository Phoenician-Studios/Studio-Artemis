import { expect, test } from "@playwright/test";
import { newAccount, signIn, signUp, testPassword } from "./support/accounts";
import { seedBilledClient } from "./support/emulators";
import { fakeClientSecret, stubStripeJs } from "./support/stripe-js";

// Stripe calls go to the stand-in started by playwright.config.ts.
test("subscribing to a plan opens embedded Stripe Checkout", async ({
  page,
}) => {
  await stubStripeJs(page);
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
    fakeClientSecret,
  );
  await expect(page).toHaveURL("/portal/billing");
});

test("a client on a custom plan downloads invoices and updates their card", async ({
  page,
}) => {
  const client = await seedBilledClient("Linus");
  // Stripe's hosted pages are out of scope; only the hand-off is checked.
  await page.route("https://billing.stripe.com/**", (route) =>
    route.fulfill({ contentType: "text/html", body: "<p>Stripe portal</p>" }),
  );
  await signIn(
    page,
    { email: client.email, password: testPassword },
    "/portal/billing",
  );
  await expect(page).toHaveURL("/portal/billing");

  await expect(page.getByText("Website care")).toBeVisible();
  await expect(page.getByText("$80/mo")).toBeVisible();

  const invoices = page.getByRole("region", { name: "Invoices" });
  await expect(invoices.getByText("E2E-0001")).toBeVisible();
  await expect(
    invoices.getByRole("link", { name: "Download invoice E2E-0001 as a PDF" }),
  ).toHaveAttribute("href", "https://pay.stripe.com/invoice/in_e2e_1/pdf");

  await page.getByRole("button", { name: "Update payment method" }).click();
  await expect(page).toHaveURL(
    "https://billing.stripe.com/p/session/e2e?flow=payment_method_update",
  );
});

test("a client who has never paid sees no invoices yet", async ({ page }) => {
  await signUp(page, newAccount());
  await expect(page).toHaveURL("/portal");

  await page.goto("/portal/billing");
  await expect(
    page.getByRole("heading", { name: "No invoices yet" }),
  ).toBeVisible();
});
