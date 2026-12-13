import type { Page } from "@playwright/test";

// On phones the app sidebar (nav and account controls) lives in a drawer
// behind the Menu button; wider screens always show it.
export const openSidebar = async (page: Page) => {
  const menuButton = page.getByRole("button", { name: "Menu" });
  if (await menuButton.isVisible()) await menuButton.click();
};
