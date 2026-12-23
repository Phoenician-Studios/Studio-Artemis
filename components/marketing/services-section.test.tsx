import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { ServicesSection } from "@/components/marketing/services-section";
import { services } from "@/lib/content/services";

// The receptionist has a section of its own.
const listedServices = services.filter(({ id }) => id !== "ai-assistant");

describe("ServicesSection", () => {
  it("is a labelled region anchored at #services", () => {
    render(<ServicesSection />);

    expect(
      screen.getByRole("region", { name: "What we set up for you" }),
    ).toHaveAttribute("id", "services");
  });

  it("shows a client's website as the example, and links to it", () => {
    render(<ServicesSection />);

    expect(
      screen.getByRole("link", { name: /Southeastern Electrical Services/ }),
    ).toHaveAttribute("href", "https://seselectric.org");
  });

  it("shows them in the site's order", () => {
    render(<ServicesSection />);

    const titles = listedServices.map(({ title }) => title);
    expect(
      screen
        .getAllByRole("heading", { level: 3 })
        .map(({ textContent }) => textContent)
        .filter((heading) => titles.includes(heading)),
    ).toEqual(titles);
  });

  it.each(listedServices)(
    "sums up $title and links to its steps",
    ({ id, title, description, highlights }) => {
      render(<ServicesSection />);

      expect(
        screen.getByRole("heading", { level: 3, name: title }),
      ).toBeInTheDocument();
      expect(screen.getByText(description)).toBeInTheDocument();
      for (const highlight of highlights) {
        expect(screen.getByText(highlight)).toBeInTheDocument();
      }
      expect(
        screen.getByRole("link", {
          name: `What we do, step by step: ${title}`,
        }),
      ).toHaveAttribute("href", `/services#${id}`);
    },
  );
});
