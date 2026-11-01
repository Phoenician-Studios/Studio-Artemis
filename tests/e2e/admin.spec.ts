import { expect, test, type Page } from "@playwright/test";
import {
  createAdminAccount,
  newAccount,
  seedGuestProjectRequest,
  type Account,
} from "./support/emulators";

// Runs against the emulators; Stripe calls go to the stand-in started by
// playwright.config.ts, which hands out fake Checkout links.
const signIn = async (page: Page, account: Account, next: string) => {
  await page.goto(`/sign-in?next=${encodeURIComponent(next)}`);
  await page.getByLabel("Email").fill(account.email);
  await page.getByLabel("Password").fill(account.password);
  await page.getByRole("button", { name: "Sign in" }).click();
  await expect(page).toHaveURL(next);
};

const uniqueSuffix = () => `${Date.now()}${Math.floor(Math.random() * 1e6)}`;

test("signed-out visitors are sent to sign in", async ({ page }) => {
  await page.goto("/admin");

  await expect(page).toHaveURL("/sign-in?next=%2Fadmin");
});

test("clients without the admin claim get a 404", async ({ page }) => {
  const client = newAccount("Ada Lovelace");
  await page.goto("/sign-up");
  await page.getByLabel("Name").fill(client.name);
  await page.getByLabel("Email").fill(client.email);
  await page.getByLabel("Password").fill(client.password);
  await page.getByRole("button", { name: "Create account" }).click();
  await expect(page).toHaveURL("/portal");

  await page.goto("/admin");
  await expect(page.getByText("This page could not be found.")).toBeVisible();
  await expect(page.getByText("Project requests")).toHaveCount(0);
});

test.describe("an admin", () => {
  test.use({ permissions: ["clipboard-read", "clipboard-write"] });

  test("changes a request's status and creates a payment link", async ({
    page,
  }) => {
    const admin = newAccount("Studio Owner");
    await createAdminAccount(admin);
    const suffix = uniqueSuffix();
    const client = {
      id: `e2e-request-${suffix}`,
      name: `Grace ${suffix}`,
      email: `grace-${suffix}@example.com`,
    };
    await seedGuestProjectRequest(client);

    await signIn(page, admin, "/admin");
    await page.getByRole("link", { name: "New", exact: true }).click();
    await expect(page).toHaveURL("/admin?status=new");
    await page.getByRole("link", { name: client.name }).click();

    await expect(
      page.getByRole("heading", { level: 1, name: client.name }),
    ).toBeVisible();
    await page.getByRole("combobox", { name: "Status" }).click();
    await page.getByRole("option", { name: "Contacted" }).click();
    await expect(page.getByRole("combobox", { name: "Status" })).toBeEnabled();

    await page.reload();
    await expect(page.getByRole("combobox", { name: "Status" })).toHaveText(
      "Contacted",
    );

    await page.getByRole("button", { name: "Request payment" }).click();
    await page.getByLabel("Amount (USD)").fill("2,375");
    await page.getByRole("button", { name: "Create link" }).click();

    const link = page.getByLabel("Payment link");
    await expect(link).toHaveValue(
      /^https:\/\/checkout\.stripe\.com\/c\/pay\/cs_test_e2e_\d+$/,
    );
    await page.getByRole("button", { name: "Copy link" }).click();
    await expect(page.getByRole("button", { name: "Copied" })).toBeVisible();
    await page.getByRole("button", { name: "Done" }).click();

    const payment = page.getByRole("row", { name: /Project deposit \(50%\)/ });
    await expect(payment).toContainText("$2,375");
    await expect(payment).toContainText("Awaiting payment");

    await page.getByRole("link", { name: "All requests" }).click();
    await page.getByRole("link", { name: "Contacted", exact: true }).click();
    await expect(page.getByRole("link", { name: client.name })).toBeVisible();
  });
});
