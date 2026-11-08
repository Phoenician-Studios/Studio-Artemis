import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { SiteNav } from "@/components/layout/site-nav";

describe("SiteNav", () => {
  it("links the studio phone number for tap-to-call", () => {
    render(<SiteNav accountLink={null} />);

    expect(
      screen.getByRole("link", { name: "Call (256) 581-1214" }),
    ).toHaveAttribute("href", "tel:+12565811214");
  });

  it("hides the phone number on desktop so only the icon shows", () => {
    render(<SiteNav accountLink={null} />);

    expect(screen.getByText("(256) 581-1214")).toHaveClass("lg:sr-only");
  });
});
