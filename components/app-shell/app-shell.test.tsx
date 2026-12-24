import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { AppShell } from "@/components/app-shell/app-shell";
import { SidebarNav } from "@/components/app-shell/sidebar-nav";
import { portalNavLinks } from "@/lib/site-config";

// jsdom has no matchMedia; a phone-sized viewport is what the drawer is for.
beforeEach(() => {
  vi.stubGlobal(
    "matchMedia",
    vi.fn(() => ({
      matches: false,
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
    })),
  );
});

afterEach(() => {
  vi.unstubAllGlobals();
});

const renderShell = () =>
  render(
    <AppShell
      brand={<span>Brand</span>}
      nav={<SidebarNav label="Portal" links={portalNavLinks} />}
      account={<button type="button">Sign out</button>}
    >
      <h1>Page content</h1>
    </AppShell>,
  );

const menuButton = () => screen.getByRole("button", { name: "Menu" });
const sidebar = () =>
  document.getElementById(menuButton().getAttribute("aria-controls") ?? "");

describe("AppShell", () => {
  it("offers a way back up a long page", () => {
    vi.stubGlobal("scrollY", window.innerHeight + 1);
    renderShell();

    expect(screen.getByRole("button", { name: "Back to top" })).toBeVisible();
  });

  it("starts with the mobile sidebar closed", () => {
    renderShell();

    expect(menuButton()).toHaveAttribute("aria-expanded", "false");
    expect(sidebar()).toHaveAttribute("data-state", "closed");
    expect(screen.getByRole("main")).not.toHaveAttribute("inert");
  });

  it("puts the theme toggle in the sidebar, beside the account", () => {
    renderShell();

    const toggle = screen.getByRole("radiogroup", { name: "Theme" });
    expect(sidebar()).toContainElement(toggle);
    expect(toggle.parentElement).toContainElement(
      screen.getByRole("button", { name: "Sign out" }),
    );
  });

  it("opens the sidebar and makes the page behind it inert", async () => {
    const user = userEvent.setup();
    renderShell();

    await user.click(menuButton());

    expect(menuButton()).toHaveAttribute("aria-expanded", "true");
    expect(sidebar()).toHaveAttribute("data-state", "open");
    expect(screen.getByRole("main", { hidden: true })).toHaveAttribute("inert");
  });

  it("closes again from the same button", async () => {
    const user = userEvent.setup();
    renderShell();

    await user.click(menuButton());
    await user.click(menuButton());

    expect(menuButton()).toHaveAttribute("aria-expanded", "false");
  });

  it("closes on Escape and returns focus to the menu button", async () => {
    const user = userEvent.setup();
    renderShell();

    await user.click(menuButton());
    await user.tab();
    await user.keyboard("{Escape}");

    expect(menuButton()).toHaveAttribute("aria-expanded", "false");
    expect(menuButton()).toHaveFocus();
  });

  it("closes when the backdrop is clicked", async () => {
    const user = userEvent.setup();
    renderShell();

    await user.click(menuButton());
    await user.click(screen.getByTestId("sidebar-backdrop"));

    expect(menuButton()).toHaveAttribute("aria-expanded", "false");
  });

  it("closes when a nav link is chosen", async () => {
    const user = userEvent.setup();
    renderShell();

    await user.click(menuButton());
    await user.click(screen.getByRole("link", { name: "Billing" }));

    expect(menuButton()).toHaveAttribute("aria-expanded", "false");
  });
});
