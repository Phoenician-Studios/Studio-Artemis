import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { HomePricingSection } from "@/components/pricing/home-pricing-section";

describe("HomePricingSection", () => {
  it("shows the package, the calculator and the way to full pricing", () => {
    render(<HomePricingSection />);

    for (const name of [
      "Clear prices, in writing",
      "Build your own price",
      "What a $599 website gets you",
    ]) {
      expect(screen.getByRole("heading", { name })).toBeVisible();
    }
    expect(
      screen.getByRole("link", { name: "Get the complete package" }),
    ).toHaveAttribute(
      "href",
      "/start-project?services=google-business,website,analytics,google-ads&price=package.3",
    );
    expect(
      screen.getByRole("link", { name: "See full pricing" }),
    ).toHaveAttribute("href", "/pricing");
  });
});
