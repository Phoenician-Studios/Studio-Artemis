import { render, screen, within } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { HeroSection } from "@/components/marketing/hero-section";
import { customerStory, heroContent } from "@/lib/content/hero";

describe("HeroSection", () => {
  it("opens with the headline and what the studio sets up", () => {
    render(<HeroSection />);

    expect(
      screen.getByRole("heading", {
        level: 1,
        name: "Everything your business needs online, set up for you.",
      }),
    ).toBeInTheDocument();
    expect(screen.getByText(heroContent.description)).toBeInTheDocument();
  });

  it("links to the quote picker and the services page", () => {
    render(<HeroSection />);

    expect(
      screen.getByRole("link", { name: "Get a free quote" }),
    ).toHaveAttribute("href", "#quote");
    expect(
      screen.getByRole("link", { name: "See what is included" }),
    ).toHaveAttribute("href", "/services");
  });

  it("follows one made-up customer through all six services, in order", () => {
    render(<HeroSection />);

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
