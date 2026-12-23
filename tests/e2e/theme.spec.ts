import { expect, test, type Page } from "@playwright/test";
import { themeStorageKey } from "@/lib/theme/theme";

const html = (page: Page) => page.locator("html");

test("starts light and remembers a switch to dark across reloads", async ({
  page,
  context,
}) => {
  await page.goto("/");
  await expect(html(page)).toHaveAttribute("data-theme", "light");
  const theme = page.getByRole("radiogroup", { name: "Theme" });
  await expect(theme.getByRole("radio", { name: "Light" })).toBeChecked();

  await theme.getByRole("radio", { name: "Dark" }).click();
  await expect(html(page)).toHaveAttribute("data-theme", "dark");
  await expect(theme.getByRole("radio", { name: "Dark" })).toBeChecked();
  const cookies = await context.cookies();
  expect(cookies).toContainEqual(
    expect.objectContaining({ name: themeStorageKey, value: "dark" }),
  );

  // The inline script applies it as soon as the document exists, before the
  // page has finished parsing.
  await page.reload({ waitUntil: "commit" });
  await page.waitForSelector("body", { state: "attached" });
  expect(
    await page.evaluate(() => document.documentElement.dataset.theme),
  ).toBe("dark");
  await expect(
    page
      .getByRole("radiogroup", { name: "Theme" })
      .getByRole("radio", { name: "Dark" }),
  ).toBeChecked();
});

test("moves with the arrow keys", async ({ page }) => {
  await page.goto("/sign-in");
  const theme = page.getByRole("radiogroup", { name: "Theme" });
  await theme.getByRole("radio", { name: "Light" }).focus();

  await page.keyboard.press("ArrowRight");

  await expect(theme.getByRole("radio", { name: "Dark" })).toBeFocused();
  await expect(html(page)).toHaveAttribute("data-theme", "dark");
});
