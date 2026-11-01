import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { BrandLink } from "@/components/brand/brand-link";

describe("BrandLink", () => {
  it("links the wordmark to the homepage", () => {
    render(<BrandLink />);

    expect(
      screen.getByRole("link", { name: "Studio Artemis" }),
    ).toHaveAttribute("href", "/");
  });
});
