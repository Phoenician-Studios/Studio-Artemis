import { expect, test } from "@playwright/test";
import { newAccount, signIn, signUp, testPassword } from "./support/accounts";
import { seedClient } from "./support/emulators";

test("a client sees their own request and payment, never another client's", async ({
  page,
}) => {
  const ada = await seedClient("Ada");
  const grace = await seedClient("Grace");
  await signIn(page, { email: ada.email, password: testPassword });
  await expect(page).toHaveURL("/portal");

  await expect(page.getByText("Quote sent").first()).toBeVisible();
  await expect(page.getByText(ada.paymentDescription)).toBeVisible();
  await expect(page.getByText(grace.paymentDescription)).toHaveCount(0);

  await page.getByRole("link", { name: "All requests" }).click();
  await expect(page).toHaveURL("/portal/requests");
  await page.getByRole("link", { name: "Web application" }).click();
  await expect(
    page.getByRole("heading", { name: "Project request" }),
  ).toBeVisible();
  await expect(page.getByText(ada.company).first()).toBeVisible();

  await page.goto("/portal/billing");
  await expect(page.getByText(ada.paymentDescription)).toBeVisible();
  await expect(page.getByText(grace.paymentDescription)).toHaveCount(0);

  await page.goto(`/portal/requests/${grace.requestId}`);
  await expect(
    page.getByRole("heading", { name: "We couldn't find that" }),
  ).toBeVisible();
  await expect(page.getByText(grace.company)).toHaveCount(0);
});

test("a new client sees empty states and the plans", async ({ page }) => {
  await signUp(page, newAccount("Lin Wei"));
  await expect(page).toHaveURL("/portal");

  await expect(
    page.getByRole("heading", { name: "No requests yet" }),
  ).toBeVisible();
  await expect(
    page.getByRole("heading", { name: "No payments yet" }),
  ).toBeVisible();

  await page.getByRole("link", { name: "View billing" }).click();
  await expect(page).toHaveURL("/portal/billing");
  await expect(
    page.getByRole("heading", { level: 1, name: "Billing" }),
  ).toBeVisible();
  // The studio sets up plans from the admin; clients can't pick one here.
  await expect(
    page.getByRole("heading", { name: "Monthly plans" }),
  ).toHaveCount(0);
});
