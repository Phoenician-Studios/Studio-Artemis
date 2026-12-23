import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { AccountNavLink } from "@/components/layout/account-nav-link";
import { SiteHeader } from "@/components/layout/site-header";

// The real link reads cookies, which only exist in a server request.
vi.mock("@/components/layout/session-account-link", () => ({
  SessionAccountLink: () => <AccountNavLink isSignedIn={false} />,
}));

const expectedLinks = [
  ["Services", "/services"],
  ["Projects", "/work"],
  ["Blog", "/blog"],
  ["Call us", "tel:+12565811214"],
  ["Sign in", "/sign-in"],
  ["Get a free quote", "/start-project"],
] as const;

describe("SiteHeader", () => {
  it("renders the brand link", () => {
    render(<SiteHeader showPricing={false} />);

    expect(
      screen.getByRole("link", { name: "Studio Artemis" }),
    ).toHaveAttribute("href", "/");
  });

  it("renders the main navigation links", () => {
    render(<SiteHeader showPricing={false} />);
    const nav = screen.getByRole("navigation", { name: "Main" });

    for (const [label, href] of expectedLinks) {
      expect(within(nav).getByRole("link", { name: label })).toHaveAttribute(
        "href",
        href,
      );
    }
  });

  it("links to pricing, after Projects, once prices are public", () => {
    render(<SiteHeader showPricing />);
    const nav = screen.getByRole("navigation", { name: "Main" });

    expect(
      within(nav)
        .getAllByRole("link")
        .slice(0, 3)
        .map((link) => link.getAttribute("href")),
    ).toEqual(["/services", "/work", "/pricing"]);
  });

  it("offers the theme toggle in the header bar", () => {
    render(<SiteHeader showPricing={false} />);

    const toggle = screen.getByRole("radiogroup", { name: "Theme" });
    expect(within(toggle).getByRole("radio", { name: "Light" })).toBeVisible();
    expect(within(toggle).getByRole("radio", { name: "Dark" })).toBeVisible();
    expect(
      screen.getByRole("navigation", { name: "Main" }),
    ).not.toContainElement(toggle);
  });

  it("also offers the theme toggle in the mobile menu, for the narrowest phones", async () => {
    const user = userEvent.setup();
    render(<SiteHeader showPricing={false} />);

    await user.click(screen.getByRole("button", { name: "Open menu" }));
    const menu = screen.getByRole("dialog", { name: "Menu" });

    expect(
      within(menu).getByRole("radiogroup", { name: "Theme" }),
    ).toBeInTheDocument();
  });

  it("opens and closes the mobile menu", async () => {
    const user = userEvent.setup();
    render(<SiteHeader showPricing={false} />);

    await user.click(screen.getByRole("button", { name: "Open menu" }));
    const menu = screen.getByRole("dialog", { name: "Menu" });
    for (const [label, href] of expectedLinks) {
      expect(within(menu).getByRole("link", { name: label })).toHaveAttribute(
        "href",
        href,
      );
    }

    await user.click(within(menu).getByRole("button", { name: "Close" }));
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  });

  it("closes the mobile menu when a link is chosen", async () => {
    const user = userEvent.setup();
    render(<SiteHeader showPricing={false} />);

    await user.click(screen.getByRole("button", { name: "Open menu" }));
    const menu = screen.getByRole("dialog", { name: "Menu" });
    await user.click(within(menu).getByRole("link", { name: "Blog" }));

    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  });
});
