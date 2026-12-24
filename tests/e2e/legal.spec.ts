import { expect, test } from "@playwright/test";

const legalPages = [
  { path: "/privacy", title: "Privacy Policy", effective: "December 24, 2026" },
  { path: "/terms", title: "Terms of Service", effective: "December 24, 2026" },
];

for (const { path, title, effective } of legalPages) {
  test(`${path} renders the ${title}`, async ({ page }) => {
    await page.goto(path);

    await expect(page).toHaveTitle(`${title} | Studio Artemis`);
    await expect(
      page.getByRole("heading", { level: 1, name: title }),
    ).toBeVisible();
    await expect(page.getByText(`Effective date: ${effective}`)).toBeVisible();
  });
}
