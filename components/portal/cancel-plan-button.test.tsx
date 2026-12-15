import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { CancelPlanButton } from "@/components/portal/cancel-plan-button";

const cancellation = {
  planName: "Website care",
  endsOn: "Dec 1, 2026",
  warnings: ["On Dec 1, 2026, the services Website care covers stop."],
};

const openDialog = () =>
  userEvent.click(screen.getByRole("button", { name: "Cancel plan" }));

describe("CancelPlanButton", () => {
  it("warns that the plan's services stop before canceling", async () => {
    const cancelPlan = vi.fn();
    render(
      <CancelPlanButton cancellation={cancellation} cancelPlan={cancelPlan} />,
    );

    await openDialog();

    const dialog = screen.getByRole("alertdialog", {
      name: "Cancel Website care?",
    });
    expect(dialog).toHaveTextContent(
      "On Dec 1, 2026, the services Website care covers stop.",
    );
    expect(cancelPlan).not.toHaveBeenCalled();
  });

  it("keeps the plan when the client backs out", async () => {
    const cancelPlan = vi.fn();
    render(
      <CancelPlanButton cancellation={cancellation} cancelPlan={cancelPlan} />,
    );

    await openDialog();
    await userEvent.click(screen.getByRole("button", { name: "Keep plan" }));

    expect(screen.queryByRole("alertdialog")).not.toBeInTheDocument();
    expect(cancelPlan).not.toHaveBeenCalled();
  });

  it("cancels once confirmed and says when the plan ends", async () => {
    const cancelPlan = vi.fn(async () => ({ status: "success" as const }));
    render(
      <CancelPlanButton cancellation={cancellation} cancelPlan={cancelPlan} />,
    );

    await openDialog();
    await userEvent.click(
      screen.getByRole("button", { name: "Cancel Website care" }),
    );

    expect(cancelPlan).toHaveBeenCalledOnce();
    expect(screen.getByRole("status")).toHaveTextContent(
      "Canceled. Website care ends on Dec 1, 2026.",
    );
    expect(
      screen.queryByRole("button", { name: "Cancel plan" }),
    ).not.toBeInTheDocument();
  });

  it("explains when the cancellation fails", async () => {
    const cancelPlan = vi.fn(async () => ({
      status: "error" as const,
      message: "We couldn't reach our payment provider.",
    }));
    render(
      <CancelPlanButton cancellation={cancellation} cancelPlan={cancelPlan} />,
    );

    await openDialog();
    await userEvent.click(
      screen.getByRole("button", { name: "Cancel Website care" }),
    );

    expect(screen.getByRole("alert")).toHaveTextContent(
      "We couldn't reach our payment provider.",
    );
    expect(
      screen.getByRole("button", { name: "Cancel plan" }),
    ).toBeInTheDocument();
  });
});
