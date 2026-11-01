import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { StepProgress } from "@/components/intake/step-progress";

describe("StepProgress", () => {
  it("announces the current step", () => {
    render(<StepProgress current={2} total={3} />);

    expect(screen.getByText("Step 2 of 3")).toBeInTheDocument();
  });

  it("fills one bar per step reached", () => {
    const { container } = render(<StepProgress current={2} total={3} />);

    const bars = container.querySelectorAll("[data-slot=step-bar]");
    expect(Array.from(bars, (bar) => bar.getAttribute("data-reached"))).toEqual(
      ["true", "true", "false"],
    );
  });
});
