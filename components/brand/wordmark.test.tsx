import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { Wordmark } from "@/components/brand/wordmark";

const pathData = (detail: "full" | "compact") => {
  const { container } = render(<Wordmark detail={detail} />);
  return [...container.querySelectorAll("path")].map((path) =>
    path.getAttribute("d"),
  );
};

describe("Wordmark", () => {
  it("is announced as the company name", () => {
    render(<Wordmark detail="full" />);

    expect(
      screen.getByRole("img", { name: "Studio Artemis" }),
    ).toBeInTheDocument();
  });

  it("draws the moon and arrow differently at small sizes", () => {
    const full = pathData("full");
    const compact = pathData("compact");

    expect(compact).toHaveLength(full.length);
    expect(compact).not.toEqual(full);
  });

  it("follows the theme unless given colors", () => {
    const { container } = render(<Wordmark detail="compact" />);
    const fills = [...container.querySelectorAll("path")].map((path) =>
      path.getAttribute("fill"),
    );

    expect(fills).toEqual([
      "currentColor",
      "var(--moon-shadow)",
      "var(--primary)",
    ]);
  });

  it("takes fixed colors for images drawn outside the page", () => {
    const colors = { ink: "#111111", accent: "#222222", moonShadow: "#333333" };
    const { container } = render(<Wordmark detail="full" colors={colors} />);
    const fills = [...container.querySelectorAll("path")].map((path) =>
      path.getAttribute("fill"),
    );

    expect(fills).toEqual(["#111111", "#333333", "#222222"]);
  });
});
