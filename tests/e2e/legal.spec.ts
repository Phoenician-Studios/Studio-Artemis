import { expect, test } from "@playwright/test";

const legalPages = [
  { path: "/privacy", title: "Privacy Policy" },
  { path: "/terms", title: "Terms of Service" },
];

for (const { path, title } of legalPages) {
  test(`${path} renders the ${title}`, async ({ page }) => {
    await page.goto(path);

    await expect(page).toHaveTitle(`${title} | Studio Artemis`);
    await expect(
      page.getByRole("heading", { level: 1, name: title }),
    ).toBeVisible();
    await expect(
      page.getByText("Effective date: November 1, 2026"),
    ).toBeVisible();
  });
}
