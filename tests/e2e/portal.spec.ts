import { expect, test, type Page } from "@playwright/test";
import {
  requestIdOf,
  seedClient,
  type SeededClient,
} from "./support/portal-seed";

const signIn = async (page: Page, client: SeededClient) => {
  await page.goto("/sign-in");
  await page.getByLabel("Email").fill(client.email);
  await page.getByLabel("Password").fill(client.password);
  await page.getByRole("button", { name: "Sign in" }).click();
  await expect(page).toHaveURL("/portal");
};

test("a client sees their own request and payment, never another client's", async ({
  page,
}) => {
  const ada = await seedClient("Ada");
  const grace = await seedClient("Grace");
  await signIn(page, ada);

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

  await page.goto(`/portal/requests/${await requestIdOf(grace)}`);
  await expect(
    page.getByRole("heading", { name: "We couldn't find that" }),
  ).toBeVisible();
  await expect(page.getByText(grace.company)).toHaveCount(0);
});

test("a new client sees empty states and the plans", async ({ page }) => {
  await page.goto("/sign-up");
  await page.getByLabel("Name").fill("Lin Wei");
  await page
    .getByLabel("Email")
    .fill(`lin-${Date.now()}-${Math.floor(Math.random() * 1e6)}@example.com`);
  await page.getByLabel("Password").fill("correct horse battery");
  await page.getByRole("button", { name: "Create account" }).click();
  await expect(page).toHaveURL("/portal");

  await expect(
    page.getByRole("heading", { name: "No requests yet" }),
  ).toBeVisible();
  await expect(
    page.getByRole("heading", { name: "No payments yet" }),
  ).toBeVisible();

  await page.getByRole("link", { name: "See plans" }).click();
  await expect(page).toHaveURL("/portal/billing");
  await expect(
    page.getByRole("heading", { name: "Monthly plans" }),
  ).toBeVisible();
});
