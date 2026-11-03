import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import PricingPage, { metadata } from "@/app/(marketing)/pricing/page";

describe("PricingPage", () => {
  it("has exactly one h1", () => {
    render(<PricingPage />);

    expect(screen.getAllByRole("heading", { level: 1 })).toHaveLength(1);
  });

  it("renders its sections in order", () => {
    const { container } = render(<PricingPage />);

    expect(
      Array.from(container.querySelectorAll("section")).map(
        (section) => section.id,
      ),
    ).toEqual(["pricing", "contact"]);
  });

  it("is a public, canonical page", () => {
    expect(metadata.alternates).toEqual({ canonical: "/pricing" });
  });
});
