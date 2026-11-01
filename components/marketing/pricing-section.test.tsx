import { render, screen, within } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { PricingSection } from "@/components/marketing/pricing-section";
import { pricingAddOns, pricingTiers } from "@/lib/content/pricing";

const getTierCard = (name: string) => {
  const card = screen
    .getByRole("heading", { level: 3, name })
    .closest("[data-slot=card]");
  if (!card) throw new Error(`No card for tier ${name}`);
  return within(card as HTMLElement);
};

describe("PricingSection", () => {
  it("is a labelled region anchored at #pricing", () => {
    render(<PricingSection />);

    expect(
      screen.getByRole("region", { name: "Simple, project-based pricing" }),
    ).toHaveAttribute("id", "pricing");
  });

  it("renders every tier with its price, features and CTA", () => {
    render(<PricingSection />);

    expect(pricingTiers.map((tier) => tier.name)).toEqual([
      "Launch",
      "Growth",
      "Platform",
    ]);
    for (const tier of pricingTiers) {
      const card = getTierCard(tier.name);
      expect(card.getByText(tier.description)).toBeInTheDocument();
      expect(card.getByText(tier.price)).toBeInTheDocument();
      for (const feature of tier.features) {
        expect(card.getByText(feature)).toBeInTheDocument();
      }
      expect(card.getByRole("link", { name: tier.ctaLabel })).toHaveAttribute(
        "href",
        "/start-project",
      );
    }
  });

  it("badges only the highlighted tier", () => {
    render(<PricingSection />);

    for (const tier of pricingTiers) {
      const badge = getTierCard(tier.name).queryByText("Most popular");
      if (tier.highlight) {
        expect(badge).toBeInTheDocument();
      } else {
        expect(badge).not.toBeInTheDocument();
      }
    }
  });

  it("renders the AI assistant add-on and care plans", () => {
    render(<PricingSection />);

    expect(pricingAddOns.map((addOn) => addOn.title)).toEqual([
      "AI Assistant add-on",
      "Care plans",
    ]);
    for (const addOn of pricingAddOns) {
      expect(
        screen.getByRole("heading", { level: 3, name: addOn.title }),
      ).toBeInTheDocument();
      expect(screen.getByText(addOn.description)).toBeInTheDocument();
    }
  });
});
