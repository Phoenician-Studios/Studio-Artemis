import type { Page } from "@playwright/test";

// Below `lg` the portal and admin sidebar is a drawer behind the "Menu"
// button; while closed it is hidden from the accessibility tree. The button
// toggles, so an open drawer is left alone.
export const openSidebar = async (page: Page) => {
  const menuButton = page.getByRole("button", { name: "Menu", exact: true });
  if (!(await menuButton.isVisible())) return;
  if ((await menuButton.getAttribute("aria-expanded")) === "true") return;
  await menuButton.click();
};
