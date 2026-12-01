import { expect, test, type Page } from "@playwright/test";
import { themeStorageKey } from "@/lib/theme/theme";

const html = (page: Page) => page.locator("html");

test("starts dark and remembers a switch to light across reloads", async ({
  page,
  context,
}) => {
  await page.goto("/");
  await expect(html(page)).toHaveAttribute("data-theme", "dark");
  const theme = page.getByRole("radiogroup", { name: "Theme" });
  await expect(theme.getByRole("radio", { name: "Dark" })).toBeChecked();

  await theme.getByRole("radio", { name: "Light" }).click();
  await expect(html(page)).toHaveAttribute("data-theme", "light");
  await expect(theme.getByRole("radio", { name: "Light" })).toBeChecked();
  const cookies = await context.cookies();
  expect(cookies).toContainEqual(
    expect.objectContaining({ name: themeStorageKey, value: "light" }),
  );

  // The inline script applies it as soon as the document exists, before the
  // page has finished parsing.
  await page.reload({ waitUntil: "commit" });
  await page.waitForSelector("body", { state: "attached" });
  expect(
    await page.evaluate(() => document.documentElement.dataset.theme),
  ).toBe("light");
  await expect(
    page
      .getByRole("radiogroup", { name: "Theme" })
      .getByRole("radio", { name: "Light" }),
  ).toBeChecked();
});

test("moves with the arrow keys", async ({ page }) => {
  await page.goto("/sign-in");
  const theme = page.getByRole("radiogroup", { name: "Theme" });
  await theme.getByRole("radio", { name: "Dark" }).focus();

  await page.keyboard.press("ArrowRight");

  await expect(theme.getByRole("radio", { name: "Light" })).toBeFocused();
  await expect(html(page)).toHaveAttribute("data-theme", "light");
});
