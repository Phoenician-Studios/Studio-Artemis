import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it } from "vitest";
import { SiteHeader } from "@/components/layout/site-header";

const expectedLinks = [
  ["Services", "/#services"],
  ["Work", "/#work"],
  ["AI assistants", "/#ai"],
  ["Pricing", "/#pricing"],
  ["Start a project", "/start-project"],
] as const;

describe("SiteHeader", () => {
  it("renders the brand link", () => {
    render(<SiteHeader />);

    expect(
      screen.getByRole("link", { name: "Studio Artemis" }),
    ).toHaveAttribute("href", "/");
  });

  it("renders the main navigation links", () => {
    render(<SiteHeader />);
    const nav = screen.getByRole("navigation", { name: "Main" });

    for (const [label, href] of expectedLinks) {
      expect(within(nav).getByRole("link", { name: label })).toHaveAttribute(
        "href",
        href,
      );
    }
  });

  it("opens and closes the mobile menu", async () => {
    const user = userEvent.setup();
    render(<SiteHeader />);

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
    render(<SiteHeader />);

    await user.click(screen.getByRole("button", { name: "Open menu" }));
    const menu = screen.getByRole("dialog", { name: "Menu" });
    await user.click(within(menu).getByRole("link", { name: "Pricing" }));

    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  });
});
