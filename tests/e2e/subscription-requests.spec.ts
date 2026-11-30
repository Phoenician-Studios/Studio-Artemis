import { expect, test, type Page } from "@playwright/test";
import { signIn, testPassword } from "./support/accounts";
import { seedClient, seedSubscriptionRequest } from "./support/emulators";
import { fakeClientSecret, stubStripeJs } from "./support/stripe-js";

// Runs against the emulators; Checkout Sessions come from the fake Stripe
// server started by playwright.config.ts. The admin's side is in
// admin.spec.ts.
const pendingMessage =
  "Studio Artemis set up Website care for you at $49 a month, before tax.";

// On phones the nav lives in the sidebar drawer.
const openNav = async (page: Page) => {
  const menuButton = page.getByRole("button", { name: "Menu" });
  if (await menuButton.isVisible()) await menuButton.click();
};

const signInAs = async (page: Page, email: string) => {
  await signIn(page, { email, password: testPassword });
  await expect(page).toHaveURL("/portal");
};

test("a client is told about a monthly plan and starts it from billing", async ({
  page,
}) => {
  await stubStripeJs(page);
  const client = await seedClient("Grace");
  await seedSubscriptionRequest({ uid: client.uid });

  await signInAs(page, client.email);
  await expect(
    page.getByRole("region", { name: pendingMessage }),
  ).toBeVisible();
  await openNav(page);
  await page.getByRole("link", { name: "Billing (1 due)" }).click();
  await expect(page).toHaveURL("/portal/billing");

  const banner = page.getByRole("region", { name: pendingMessage });
  await banner.getByRole("button", { name: "Start subscription" }).click();
  const checkout = page.getByRole("dialog", { name: "Start Website care" });
  await expect(checkout.getByTestId("stripe-checkout")).toHaveText(
    fakeClientSecret,
  );
});

test("a started plan leaves no reminder behind", async ({ page }) => {
  const client = await seedClient("Linus");
  await seedSubscriptionRequest({ uid: client.uid, status: "paid" });

  await signInAs(page, client.email);
  await expect(page.getByRole("region", { name: pendingMessage })).toHaveCount(
    0,
  );
  await openNav(page);
  await expect(
    page.getByRole("link", { name: "Billing", exact: true }),
  ).toBeVisible();
});
