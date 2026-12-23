import { render, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import HomePage, { metadata } from "@/app/(marketing)/page";
import { isPricingPublished } from "@/lib/pricing/is-pricing-published";

vi.mock("@/lib/pricing/is-pricing-published", () => ({
  isPricingPublished: vi.fn(),
}));

describe("HomePage", () => {
  beforeEach(() => vi.mocked(isPricingPublished).mockResolvedValue(false));

  it("has exactly one h1", async () => {
    render(await HomePage());

    expect(screen.getAllByRole("heading", { level: 1 })).toHaveLength(1);
  });

  it("renders the sections in design order", async () => {
    const { container } = render(await HomePage());

    expect(
      Array.from(container.querySelectorAll("section")).map(
        (section) => section.id,
      ),
    ).toEqual([
      "top",
      "services",
      "ai",
      "work",
      "process",
      "questions",
      "contact",
    ]);
  });

  it("adds the prices once they are public", async () => {
    vi.mocked(isPricingPublished).mockResolvedValue(true);
    const { container } = render(await HomePage());

    expect(
      screen.getByRole("heading", { name: "Clear prices, in writing" }),
    ).toBeVisible();
    expect(
      Array.from(container.querySelectorAll("section"), ({ id }) => id),
    ).toEqual(expect.arrayContaining(["process", "pricing", "questions"]));
  });

  it("is the canonical home of the site", () => {
    expect(metadata.alternates).toEqual({ canonical: "/" });
  });
});
