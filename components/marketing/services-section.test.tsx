import { render, screen, within } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { ServicesSection } from "@/components/marketing/services-section";
import { services } from "@/lib/content/services";

describe("ServicesSection", () => {
  it("is a labelled region anchored at #services", () => {
    render(<ServicesSection />);

    expect(
      screen.getByRole("region", { name: "What we build" }),
    ).toHaveAttribute("id", "services");
  });

  it("renders a card for every service", () => {
    render(<ServicesSection />);

    expect(services.length).toBeGreaterThan(0);
    for (const service of services) {
      const heading = screen.getByRole("heading", {
        level: 3,
        name: service.title,
      });
      const card = heading.closest("[data-slot=card]");
      expect(card).not.toBeNull();
      expect(
        within(card as HTMLElement).getByText(service.description),
      ).toBeInTheDocument();
    }
  });
});
