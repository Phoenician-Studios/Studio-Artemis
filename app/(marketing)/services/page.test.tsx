import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import ServicesPage, { metadata } from "@/app/(marketing)/services/page";

describe("ServicesPage", () => {
  it("has exactly one h1", () => {
    render(<ServicesPage />);

    expect(screen.getAllByRole("heading", { level: 1 })).toHaveLength(1);
  });

  it("renders its sections in order", () => {
    const { container } = render(<ServicesPage />);

    expect(
      Array.from(container.querySelectorAll("section")).map(
        (section) => section.id,
      ),
    ).toEqual(["services", "help", "process", "industries", "contact"]);
  });

  it("is a public, canonical page", () => {
    expect(metadata.alternates).toEqual({ canonical: "/services" });
  });
});
