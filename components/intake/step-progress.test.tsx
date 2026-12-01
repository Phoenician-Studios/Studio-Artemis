import { render, screen, within } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { StepProgress } from "@/components/intake/step-progress";

describe("StepProgress", () => {
  it("announces the current step", () => {
    render(<StepProgress current={2} />);

    expect(screen.getByText("Step 2 of 3")).toBeInTheDocument();
  });

  it("names every step in order and marks the current one", () => {
    render(<StepProgress current={2} />);

    const steps = within(
      screen.getByRole("list", { name: "Steps" }),
    ).getAllByRole("listitem");

    expect(steps.map((step) => step.textContent)).toEqual([
      "Services",
      "Budget and timing",
      "Contact",
    ]);
    expect(steps[1]).toHaveAttribute("aria-current", "step");
    expect(steps[0]).not.toHaveAttribute("aria-current");
  });

  it("fills one bar per step reached", () => {
    const { container } = render(<StepProgress current={2} />);

    const bars = container.querySelectorAll("[data-slot=step-bar]");
    expect(Array.from(bars, (bar) => bar.getAttribute("data-reached"))).toEqual(
      ["true", "true", "false"],
    );
  });

  it("draws the steps still ahead in a token that stands out from the page", () => {
    const { container } = render(<StepProgress current={1} />);

    const ahead = container.querySelectorAll(
      "[data-slot=step-bar][data-reached=false]",
    );
    for (const bar of ahead) {
      expect(bar).toHaveClass("bg-subtle-foreground");
      expect(bar).not.toHaveClass("bg-border");
    }
  });
});
