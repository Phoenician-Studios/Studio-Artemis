import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { PlanAutoPay } from "@/components/portal/plan-auto-pay";

const checkbox = () =>
  screen.getByRole("checkbox", { name: "Pay automatically each month" });

describe("PlanAutoPay", () => {
  it("shows the plan's current setting", () => {
    render(<PlanAutoPay autoPay={false} setAutoPay={vi.fn()} />);

    expect(checkbox()).not.toBeChecked();
  });

  it("turns auto pay off", async () => {
    const setAutoPay = vi.fn(async () => ({ status: "success" as const }));
    render(<PlanAutoPay autoPay setAutoPay={setAutoPay} />);

    await userEvent.click(checkbox());

    expect(setAutoPay).toHaveBeenCalledWith(false);
    expect(checkbox()).not.toBeChecked();
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
  });

  it("puts the setting back and explains when the change fails", async () => {
    const setAutoPay = vi.fn(async () => ({
      status: "error" as const,
      message: "We couldn't reach our payment provider.",
    }));
    render(<PlanAutoPay autoPay setAutoPay={setAutoPay} />);

    await userEvent.click(checkbox());

    expect(checkbox()).toBeChecked();
    expect(screen.getByRole("alert")).toHaveTextContent(
      "We couldn't reach our payment provider.",
    );
  });
});
