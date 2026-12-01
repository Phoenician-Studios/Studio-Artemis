import { render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { WorkSection } from "@/components/marketing/work-section";

// The real list is even today, so an odd one is forced here to cover the
// card that would otherwise sit alone on the last row.
vi.mock("@/lib/content/work", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/lib/content/work")>();
  return { ...actual, caseStudies: actual.caseStudies.slice(0, 3) };
});

describe("WorkSection with an odd number of case studies", () => {
  it("widens the last card to span both columns", () => {
    render(<WorkSection />);

    expect(
      screen.getAllByRole("article").map((article) => article.dataset.layout),
    ).toEqual(["stacked", "stacked", "wide"]);
  });
});
