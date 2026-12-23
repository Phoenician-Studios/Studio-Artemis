import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { ProcessSection } from "@/components/marketing/process-section";

describe("ProcessSection", () => {
  it("lists the four steps in order", () => {
    render(<ProcessSection />);

    expect(
      screen.getByRole("region", { name: "How it works" }),
    ).toHaveAttribute("id", "process");
    expect(
      screen
        .getAllByRole("heading", { level: 3 })
        .map(({ textContent }) => textContent),
    ).toEqual([
      "We talk",
      "You get the price in writing",
      "We set it up",
      "You take the keys",
    ]);
  });
});
