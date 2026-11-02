import { render, screen, within } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { IndustriesSection } from "@/components/marketing/industries-section";
import { industries } from "@/lib/content/industries";

describe("IndustriesSection", () => {
  it("is a labelled region anchored at #industries", () => {
    render(<IndustriesSection />);

    expect(
      screen.getByRole("region", { name: "Who we work with" }),
    ).toHaveAttribute("id", "industries");
  });

  it("lists every industry with examples", () => {
    render(<IndustriesSection />);
    const items = screen.getAllByRole("listitem");

    expect(items).toHaveLength(industries.length);
    industries.forEach(({ name, examples }, index) => {
      const item = within(items[index]!);
      expect(item.getByRole("heading", { level: 3, name })).toBeInTheDocument();
      expect(item.getByText(examples)).toBeInTheDocument();
    });
  });
});
