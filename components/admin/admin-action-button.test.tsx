import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { AdminActionButton } from "@/components/admin/admin-action-button";
import type { ActionResult } from "@/lib/types/action-result";

describe("AdminActionButton", () => {
  it("runs the action", async () => {
    const onAction = vi.fn(async (): Promise<ActionResult> => ({
      status: "success",
    }));
    const user = userEvent.setup();
    render(<AdminActionButton label="Decline" onAction={onAction} />);

    await user.click(screen.getByRole("button", { name: "Decline" }));

    expect(onAction).toHaveBeenCalledTimes(1);
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
  });

  it("shows why the action failed", async () => {
    const onAction = vi.fn(async (): Promise<ActionResult> => ({
      status: "error",
      message: "This request was already answered.",
    }));
    const user = userEvent.setup();
    render(<AdminActionButton label="Decline" onAction={onAction} />);

    await user.click(screen.getByRole("button", { name: "Decline" }));

    expect(await screen.findByRole("alert")).toHaveTextContent(
      "This request was already answered.",
    );
  });
});
