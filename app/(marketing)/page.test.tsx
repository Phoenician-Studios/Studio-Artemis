import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import HomePage from "@/app/(marketing)/page";

describe("HomePage", () => {
  it("has exactly one h1", () => {
    render(<HomePage />);

    expect(screen.getAllByRole("heading", { level: 1 })).toHaveLength(1);
  });

  it("renders the sections in design order", () => {
    const { container } = render(<HomePage />);

    expect(
      Array.from(container.querySelectorAll("section")).map(
        (section) => section.id,
      ),
    ).toEqual(["top", "services", "work", "ai", "pricing", "contact"]);
  });
});
