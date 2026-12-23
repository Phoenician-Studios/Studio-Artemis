import { expect, test } from "@playwright/test";
import { newAccount, signIn, signUp, testPassword } from "./support/accounts";
import {
  seedBilledClient,
  seedSubscriptionRequest,
  settleSubscriptionRequest,
} from "./support/emulators";

// Stripe calls go to the stand-in started by playwright.config.ts.
test("a client on a custom plan sets auto pay, downloads invoices and updates their card", async ({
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

  // Plans pay automatically until the client opts out.
  const autoPay = page.getByRole("checkbox", {
    name: "Pay automatically each month",
  });
  await expect(autoPay).toBeChecked();
  await autoPay.click();
  await expect(autoPay).not.toBeChecked();
  await expect(page.getByText(/invoice by email each month/)).toBeVisible();
  await expect(
    page.getByRole("alert").filter({ hasText: /try again|plan/ }),
  ).toHaveCount(0);

  const invoices = page.getByRole("region", { name: "Invoices" });
  await expect(invoices.getByText("E2E-0001")).toBeVisible();
  await expect(
    invoices.getByRole("link", { name: "Download invoice E2E-0001 as a PDF" }),
  ).toHaveAttribute("href", "https://pay.stripe.com/invoice/in_e2e_1/pdf");

  // The fake Stripe reports a saved card for every customer.
  await page.getByRole("button", { name: "Update payment method" }).click();
  await expect(page).toHaveURL(
    "https://billing.stripe.com/p/session/e2e?flow=payment_method_update",
  );
});

test("a client who has never paid can add a card before any invoice", async ({
  page,
}) => {
  await signUp(page, newAccount());
  await expect(page).toHaveURL("/portal");

  await page.goto("/portal/billing");
  await expect(
    page.getByRole("heading", { name: "No invoices yet" }),
  ).toBeVisible();
  // No Stripe customer yet, so no card on file. Adding one creates the
  // customer and opens Stripe's payment method form.
  await page.route("https://billing.stripe.com/**", (route) =>
    route.fulfill({ contentType: "text/html", body: "<p>Stripe portal</p>" }),
  );
  await page.getByRole("button", { name: "Add payment method" }).click();
  await expect(page).toHaveURL(
    "https://billing.stripe.com/p/session/e2e?flow=payment_method_update",
  );
});

test("a client downloads the receipt of a payment", async ({ page }) => {
  const client = await seedBilledClient("Ada");
  await signIn(
    page,
    { email: client.email, password: testPassword },
    `/portal/payments/${client.paymentId}`,
  );

  const receiptLink = page.getByRole("link", { name: "Download receipt" });
  await expect(receiptLink).toHaveAttribute("target", "_blank");
  const href = await receiptLink.getAttribute("href");
  if (!href) throw new Error("The receipt link has no href.");

  // Stripe's hosted receipt is out of scope, and Playwright can't intercept
  // a redirect's target, so only the hand-off is checked.
  const response = await page.request.get(href, { maxRedirects: 0 });
  expect(response.status()).toBe(307);
  expect(response.headers().location).toBe(
    `https://pay.stripe.com/receipts/e2e/pi_${client.paymentId.slice(3)}`,
  );
});

test("a plan just started from Checkout hides its banner and shows up without a reload", async ({
  page,
}) => {
  const client = await seedBilledClient("Grace");
  const subscriptionRequestId = await seedSubscriptionRequest({
    uid: client.uid,
  });
  // As Stripe returns from Checkout, before the webhook has landed.
  const sessionId = `cs_e2e__${client.uid}__${subscriptionRequestId}`;
  await signIn(
    page,
    { email: client.email, password: testPassword },
    `/portal/billing?checkout=success&session_id=${sessionId}`,
  );

  await expect(page.getByRole("status")).toContainText(/processing/);
  await expect(
    page.getByRole("button", { name: "Start subscription" }),
  ).toHaveCount(0);

  await settleSubscriptionRequest({
    uid: client.uid,
    subscriptionRequestId,
    planName: "Hosting care",
  });

  await expect(page.getByText("Hosting care")).toBeVisible();
  await expect(
    page.getByRole("button", { name: "Start subscription" }),
  ).toHaveCount(0);
});

test("a client cancels a monthly service after a warning, then undoes it", async ({
  page,
}) => {
  const client = await seedBilledClient("Hedy");
  await signIn(
    page,
    { email: client.email, password: testPassword },
    "/portal/services",
  );

  await page
    .getByRole("button", { name: "Cancel service: Website care" })
    .click();
  const dialog = page.getByRole("alertdialog", {
    name: "Cancel Website care?",
  });
  await expect(dialog).toContainText(/Everything Website care covers stops/);
  await dialog.getByRole("button", { name: "Cancel Website care" }).click();
  await expect(page.getByRole("status")).toContainText(
    /Website care is canceled/,
  );

  await page
    .getByRole("button", { name: "Undo cancellation: Website care" })
    .click();
  await expect(page.getByRole("status")).toContainText(
    /Website care is no longer canceled/,
  );
});
