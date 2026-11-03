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

test("the site header stays at the top while the page scrolls", async ({
  page,
}) => {
  await page.goto("/");

  await page.evaluate(() => window.scrollTo(0, 2000));

  const header = page.getByRole("banner");
  await expect
    .poll(() =>
      header.evaluate((element) => element.getBoundingClientRect().top),
    )
    .toBe(0);
  await expect(
    header.getByRole("link", { name: "Studio Artemis" }),
  ).toBeVisible();
});
