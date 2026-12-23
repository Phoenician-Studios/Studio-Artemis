import { render, screen, within } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { HeroSection } from "@/components/marketing/hero-section";
import { customerStory, heroContent } from "@/lib/content/hero";

describe("HeroSection", () => {
  it("opens with the headline and what the studio sets up", () => {
    render(<HeroSection showPricing />);

    expect(
      screen.getByRole("heading", {
        level: 1,
        name: "Everything your business needs online, set up for you.",
      }),
    ).toBeInTheDocument();
    expect(screen.getByText(heroContent.description)).toBeInTheDocument();
  });

  it("links to the prices and the services page", () => {
    render(<HeroSection showPricing />);

    expect(
      screen.getByRole("link", { name: "See our prices" }),
    ).toHaveAttribute("href", "#pricing");
    expect(
      screen.getByRole("link", { name: "See what is included" }),
    ).toHaveAttribute("href", "/services");
  });

  it("links to the contact form while prices are hidden", () => {
    render(<HeroSection showPricing={false} />);

    expect(screen.getByRole("link", { name: "Contact us" })).toHaveAttribute(
      "href",
      "/contact",
    );
    expect(screen.queryByRole("link", { name: "See our prices" })).toBeNull();
  });

  it("follows one made-up customer through all six services, in order", () => {
    render(<HeroSection showPricing />);

    expect(
      screen.getByText("Example, with a made-up customer"),
    ).toBeInTheDocument();
    expect(
      within(screen.getByRole("list"))
        .getAllByRole("heading", { level: 3 })
        .map(({ textContent }) => textContent),
    ).toEqual(customerStory.steps.map(({ title }) => title));
  });
});
