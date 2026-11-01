import { expect, test } from "@playwright/test";

test("the wizard walks from services to contact details", async ({ page }) => {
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
