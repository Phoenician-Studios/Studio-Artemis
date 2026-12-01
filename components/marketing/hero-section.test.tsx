import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { HeroSection } from "@/components/marketing/hero-section";
import { services } from "@/lib/content/services";

describe("HeroSection", () => {
  it("renders the page heading", () => {
    render(<HeroSection />);

    expect(
      screen.getByRole("heading", {
        level: 1,
        name: "We build software that hits the mark.",
      }),
    ).toBeInTheDocument();
  });

  it("describes the studio under the heading", () => {
    render(<HeroSection />);

    expect(
      screen.getByText(
        "Custom software, built properly. Web apps, mobile apps and websites, designed and engineered to last.",
      ),
    ).toBeInTheDocument();
  });

  it("orbits the services around the hero as decoration only", () => {
    render(<HeroSection />);

    for (const service of services) {
      expect(
        screen.getByText(service.title).closest('[aria-hidden="true"]'),
      ).not.toBeNull();
    }
  });

  it("links the primary CTA to the Start a project page", () => {
    render(<HeroSection />);

    expect(
      screen.getByRole("link", { name: "Book a free discovery call" }),
    ).toHaveAttribute("href", "/start-project");
  });

  it("links the secondary CTA to the projects section", () => {
    render(<HeroSection />);

    expect(
      screen.getByRole("link", { name: "See our projects" }),
    ).toHaveAttribute("href", "/work");
  });
});
