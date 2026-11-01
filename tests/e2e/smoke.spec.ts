import { expect, test } from "@playwright/test";

test("home page renders the site header and footer", async ({ page }) => {
  await page.goto("/");

  await expect(
    page.getByRole("link", { name: "Studio Artemis" }).first(),
  ).toBeVisible();
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
  await expect(
    page.getByRole("navigation", { name: "Legal" }).getByRole("link", {
      name: "Privacy Policy",
    }),
  ).toBeVisible();
});
