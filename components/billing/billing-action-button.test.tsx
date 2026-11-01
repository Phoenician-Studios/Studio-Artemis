import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { BillingActionButton } from "@/components/billing/billing-action-button";
import type { ActionResult } from "@/lib/types/action-result";

describe("BillingActionButton", () => {
  it("runs the action when clicked", async () => {
    const action = vi.fn(async (): Promise<ActionResult> => ({
      status: "success",
    }));
    const user = userEvent.setup();
    render(
      <BillingActionButton action={action}>Subscribe</BillingActionButton>,
    );

    await user.click(screen.getByRole("button", { name: "Subscribe" }));

    expect(action).toHaveBeenCalledOnce();
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
  });

  it("shows the message of a failed action", async () => {
    const action = async (): Promise<ActionResult> => ({
      status: "error",
      message: "Please try again in a moment.",
    });
    const user = userEvent.setup();
    render(
      <BillingActionButton action={action}>Subscribe</BillingActionButton>,
    );

    await user.click(screen.getByRole("button", { name: "Subscribe" }));

    expect(await screen.findByRole("alert")).toHaveTextContent(
      "Please try again in a moment.",
    );
    expect(screen.getByRole("button", { name: "Subscribe" })).toBeEnabled();
  });
});
