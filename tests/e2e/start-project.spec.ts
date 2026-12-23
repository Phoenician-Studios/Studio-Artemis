import { expect, test, type Page } from "@playwright/test";
import { uniqueSuffix } from "./support/accounts";
import { findProjectRequestsByEmail } from "./support/emulators";

const pickServicesBudgetAndTiming = async (page: Page) => {
  await page.goto("/start-project");

  await expect(page.getByText("Step 1 of 3")).toBeVisible();
  await page.getByRole("button", { name: /Web application/ }).click();
  await page.getByRole("button", { name: "Continue" }).click();

  await expect(
    page.getByRole("heading", { name: "Budget and timing" }),
  ).toBeVisible();
  await page.getByRole("radio", { name: "$10k–25k" }).click();
  await page.getByRole("radio", { name: "1–3 months" }).click();
  await page.getByRole("button", { name: "Continue" }).click();
};

test("the wizard walks from services to contact details", async ({ page }) => {
  await pickServicesBudgetAndTiming(page);

  await expect(
    page.getByRole("heading", { name: "Tell us about you" }),
  ).toBeFocused();
  await expect(
    page.getByText("Web application · $10k–25k · 1–3 months"),
  ).toBeVisible();
  await expect(
    page.getByRole("button", { name: "Send request" }),
  ).toBeVisible();
});

test("the homepage's picks carry over to the form", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("checkbox", { name: "Google Ads" }).click();
  await page.getByRole("checkbox", { name: "Brand logo" }).click();
  await page.getByRole("link", { name: "Get a quote for 6 services" }).click();

  await expect(page).toHaveURL(/\/start-project$/);
  await expect(page.getByRole("button", { pressed: true })).toHaveText([
    /^Google Business Profile/,
    /^Analytics/,
    /^Website/,
    /^Admin dashboard/,
    /^AI phone or chat assistant/,
    /^Brand logo/,
  ]);
});

test("a submitted request is stored in Firestore", async ({ page }) => {
  const email = `grace-${uniqueSuffix()}@example.com`;
  await pickServicesBudgetAndTiming(page);

  await page.getByLabel("Name").fill("Grace Hopper");
  await page.getByLabel("Email").fill(email);
  await page.getByLabel("Company").fill("Hopper Logistics");
  await page
    .getByLabel("What problem should this solve?")
    .fill("Our booking calls go to voicemail after hours.");
  await page.getByRole("button", { name: "Send request" }).click();

  await expect(
    page.getByRole("heading", { name: "Request received." }),
  ).toBeVisible();
  await expect
    .poll(() => findProjectRequestsByEmail(email))
    .toEqual([
      expect.objectContaining({
        uid: null,
        name: "Grace Hopper",
        company: "Hopper Logistics",
        services: ["web-app"],
        budget: "10k-25k",
        timeline: "1-3-months",
        status: "new",
      }),
    ]);
});

test("a reload picks up where the visitor left off", async ({ page }) => {
  await pickServicesBudgetAndTiming(page);
  await page.getByLabel("Name").fill("Grace Hopper");
  const leaveWarnings: string[] = [];
  page.on("dialog", async (dialog) => {
    leaveWarnings.push(dialog.type());
    await dialog.accept();
  });

  await page.reload();

  expect(leaveWarnings).toEqual(["beforeunload"]);
  await expect(page.getByText("Step 3 of 3")).toBeVisible();
  await expect(page.getByLabel("Name")).toHaveValue("Grace Hopper");
  await expect(
    page.getByText("Web application · $10k–25k · 1–3 months"),
  ).toBeVisible();
});

test("leaving with unsent answers asks first", async ({ page }) => {
  await page.goto("/start-project");
  await page.getByRole("button", { name: /Web application/ }).click();

  await page.getByRole("link", { name: "Back to site" }).click();
  const dialog = page.getByRole("alertdialog", {
    name: "Leave before sending?",
  });
  await expect(dialog).toBeVisible();

  await dialog.getByRole("button", { name: "Keep editing" }).click();
  await expect(dialog).toBeHidden();
  await expect(page).toHaveURL(/\/start-project$/);

  await page.getByRole("link", { name: "Back to site" }).click();
  await dialog.getByRole("button", { name: "Leave" }).click();
  await expect(page).toHaveURL(/\/$/);
});
