import { expect, type Page } from "@playwright/test";

// Tailwind's `lg` breakpoint: from this width up the sidebar sits inline.
const DRAWER_MAX_WIDTH_EXCLUSIVE = 1024;

const usesDrawerLayout = (page: Page) => {
  const viewport = page.viewportSize();
  return viewport !== null && viewport.width < DRAWER_MAX_WIDTH_EXCLUSIVE;
};

// Below `lg` the portal and admin sidebar is a drawer behind the "Menu"
// button; while closed it is hidden from the accessibility tree. The layout
// is decided from the viewport rather than by probing the button, which may
// not have rendered yet. A click that lands before hydration is lost, so it
// is retried until the drawer reports open. The button toggles, so a drawer
// that is already open is never clicked.
export const openSidebar = async (page: Page) => {
  if (!usesDrawerLayout(page)) return;

  const menuButton = page.getByRole("button", { name: "Menu", exact: true });
  await expect(menuButton).toBeVisible();
  await expect(async () => {
    if ((await menuButton.getAttribute("aria-expanded")) !== "true") {
      await menuButton.click();
    }
    await expect(menuButton).toHaveAttribute("aria-expanded", "true", {
      timeout: 1_000,
    });
  }).toPass();
};
