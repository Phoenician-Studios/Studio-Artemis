import { render, screen, within } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { CopyrightNotice } from "@/components/layout/copyright-notice";
import { SiteFooter } from "@/components/layout/site-footer";

// The real notice is an async cached Server Component, which React Testing
// Library cannot render; it has its own test.
vi.mock("@/components/layout/current-copyright-notice", () => ({
  CurrentCopyrightNotice: () => <CopyrightNotice year={2027} />,
}));

describe("SiteFooter", () => {
  it("shows the copyright notice", () => {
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

  it("links the studio phone number for tap-to-call", () => {
    render(<SiteFooter />);
    const nav = screen.getByRole("navigation", { name: "Legal" });

    expect(
      within(nav).getByRole("link", { name: "(256) 581-1214" }),
    ).toHaveAttribute("href", "tel:+12565811214");
  });

  it("links to the website design page", () => {
    render(<SiteFooter />);

    expect(
      screen.getByRole("link", {
        name: "Website design in Jacksonville, Alabama",
      }),
    ).toHaveAttribute("href", "/website-design");
  });

  it("says the studio is independent of Google", () => {
    render(<SiteFooter />);

    expect(
      screen.getByText(/Studio Artemis is an independent company\./),
    ).toBeInTheDocument();
  });

  it("states where the company is registered", () => {
    render(<SiteFooter />);

    expect(
      screen.getByText(
        /Studio Artemis LLC is a limited liability company registered in the State of Alabama\./,
      ),
    ).toBeInTheDocument();
  });
});
