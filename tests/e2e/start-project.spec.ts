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
  await page.getByRole("button", { name: "$10k–25k" }).click();
  await page.getByRole("button", { name: "1–3 months" }).click();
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
