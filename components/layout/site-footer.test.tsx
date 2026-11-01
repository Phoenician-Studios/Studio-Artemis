import { render, screen, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { SiteFooter } from "@/components/layout/site-footer";

describe("SiteFooter", () => {
  beforeEach(() => {
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(new Date("2027-03-15T12:00:00Z"));
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it("shows the copyright for the current year", () => {
    render(<SiteFooter />);

    expect(
      screen.getByText("© 2027 Studio Artemis LLC. All rights reserved."),
    ).toBeInTheDocument();
  });

  it("links to the legal pages and the studio email", () => {
    render(<SiteFooter />);
    const nav = screen.getByRole("navigation", { name: "Legal" });

    expect(
      within(nav).getByRole("link", { name: "Privacy Policy" }),
    ).toHaveAttribute("href", "/privacy");
    expect(
      within(nav).getByRole("link", { name: "Terms of Service" }),
    ).toHaveAttribute("href", "/terms");
    expect(
      within(nav).getByRole("link", { name: "hello@studioartemis.io" }),
    ).toHaveAttribute("href", "mailto:hello@studioartemis.io");
  });

  it("states where the company is registered", () => {
    render(<SiteFooter />);

    expect(
      screen.getByText(
        "Studio Artemis LLC is a limited liability company registered in the State of Alabama.",
      ),
    ).toBeInTheDocument();
  });
});
