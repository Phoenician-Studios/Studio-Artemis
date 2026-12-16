import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { TrashIcon } from "@heroicons/react/24/outline";
import { describe, expect, it, vi } from "vitest";
import { AdminActionButton } from "@/components/admin/admin-action-button";
import type { ActionResult } from "@/lib/types/action-result";

const succeed = async (): Promise<ActionResult> => ({ status: "success" });

const confirmation = {
  title: "Decline this request?",
  description: "The visitor is not told, and this can't be undone.",
  confirmLabel: "Decline request",
};

describe("AdminActionButton", () => {
  it("runs the action", async () => {
    const onAction = vi.fn(succeed);
    const user = userEvent.setup();
    render(
      <AdminActionButton
        label="Decline"
        pendingLabel="Declining…"
        onAction={onAction}
      />,
    );

    await user.click(screen.getByRole("button", { name: "Decline" }));

    expect(onAction).toHaveBeenCalledTimes(1);
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
  });

  it("can show only an icon, named for screen readers", () => {
    render(
      <AdminActionButton
        label="Delete"
        icon={<TrashIcon aria-hidden />}
        aria-label="Delete Pricing"
        pendingLabel="Deleting…"
        confirm={confirmation}
        onAction={vi.fn(succeed)}
      />,
    );

    const button = screen.getByRole("button", { name: "Delete Pricing" });
    expect(button).toHaveAttribute("title", "Delete");
    expect(button).not.toHaveTextContent("Delete");
  });

  it("turns off with the reason shown, so it never asks to confirm", async () => {
    const onAction = vi.fn(succeed);
    const user = userEvent.setup();
    render(
      <AdminActionButton
        label="Delete"
        icon={<TrashIcon aria-hidden />}
        aria-label="Delete Pricing"
        pendingLabel="Deleting…"
        confirm={confirmation}
        disabledReason="Paid, so it stays on record."
        onAction={onAction}
      />,
    );

    const button = screen.getByRole("button", { name: "Delete Pricing" });
    expect(button).toBeDisabled();
    expect(button).toHaveAccessibleDescription("Paid, so it stays on record.");
    expect(screen.getByText("Paid, so it stays on record.")).toBeVisible();

    await user.click(button);
    expect(screen.queryByRole("alertdialog")).not.toBeInTheDocument();
    expect(onAction).not.toHaveBeenCalled();
  });

  it("shares its row with other controls, with the reason under the row", () => {
    render(
      <AdminActionButton
        label="Delete"
        icon={<TrashIcon aria-hidden />}
        aria-label="Delete Pricing"
        pendingLabel="Deleting…"
        disabledReason="Paid, so it stays on record."
        alongside={<button type="button">Edit Pricing</button>}
        onAction={vi.fn(succeed)}
      />,
    );

    const edit = screen.getByRole("button", { name: "Edit Pricing" });
    const remove = screen.getByRole("button", { name: "Delete Pricing" });
    const reason = screen.getByText("Paid, so it stays on record.");
    expect(remove.parentElement).toBe(edit.parentElement);
    expect(edit.parentElement).not.toContainElement(reason);
    expect(edit.compareDocumentPosition(remove)).toBe(
      Node.DOCUMENT_POSITION_FOLLOWING,
    );
  });

  it("shows why the action failed", async () => {
    const onAction = vi.fn(async (): Promise<ActionResult> => ({
      status: "error",
      message: "This request was already answered.",
    }));
    const user = userEvent.setup();
    render(
      <AdminActionButton
        label="Decline"
        pendingLabel="Declining…"
        onAction={onAction}
      />,
    );

    await user.click(screen.getByRole("button", { name: "Decline" }));

    expect(await screen.findByRole("alert")).toHaveTextContent(
      "This request was already answered.",
    );
  });

  it("says the action is running", async () => {
    const user = userEvent.setup();
    render(
      <AdminActionButton
        label="Decline"
        pendingLabel="Declining…"
        onAction={() => new Promise(() => {})}
      />,
    );

    await user.click(screen.getByRole("button", { name: "Decline" }));

    const button = screen.getByRole("button", { name: "Declining…" });
    expect(button).toBeDisabled();
    expect(button).toHaveAttribute("aria-busy", "true");
  });

  describe("with a confirmation", () => {
    it("asks before running the action", async () => {
      const onAction = vi.fn(succeed);
      const user = userEvent.setup();
      render(
        <AdminActionButton
          label="Decline"
          pendingLabel="Declining…"
          confirm={confirmation}
          onAction={onAction}
        />,
      );

      await user.click(screen.getByRole("button", { name: "Decline" }));

      const dialog = screen.getByRole("alertdialog", {
        name: "Decline this request?",
      });
      expect(dialog).toHaveAccessibleDescription(confirmation.description);
      expect(onAction).not.toHaveBeenCalled();
    });

    it("does nothing when the admin backs out", async () => {
      const onAction = vi.fn(succeed);
      const user = userEvent.setup();
      render(
        <AdminActionButton
          label="Decline"
          pendingLabel="Declining…"
          confirm={confirmation}
          onAction={onAction}
        />,
      );

      await user.click(screen.getByRole("button", { name: "Decline" }));
      await user.click(screen.getByRole("button", { name: "Keep it" }));

      expect(screen.queryByRole("alertdialog")).not.toBeInTheDocument();
      expect(onAction).not.toHaveBeenCalled();
    });

    it("runs the action once confirmed and closes", async () => {
      const onAction = vi.fn(succeed);
      const user = userEvent.setup();
      render(
        <AdminActionButton
          label="Decline"
          pendingLabel="Declining…"
          confirm={confirmation}
          onAction={onAction}
        />,
      );

      await user.click(screen.getByRole("button", { name: "Decline" }));
      await user.click(screen.getByRole("button", { name: "Decline request" }));

      expect(onAction).toHaveBeenCalledTimes(1);
      expect(screen.queryByRole("alertdialog")).not.toBeInTheDocument();
    });

    it("stays open and busy while the action runs", async () => {
      const user = userEvent.setup();
      render(
        <AdminActionButton
          label="Decline"
          pendingLabel="Declining…"
          confirm={confirmation}
          onAction={() => new Promise(() => {})}
        />,
      );

      await user.click(screen.getByRole("button", { name: "Decline" }));
      await user.click(screen.getByRole("button", { name: "Decline request" }));

      const dialog = screen.getByRole("alertdialog");
      expect(dialog).toBeInTheDocument();
      const confirmButton = screen.getByRole("button", { name: "Declining…" });
      expect(confirmButton).toBeDisabled();
      expect(confirmButton).toHaveAttribute("aria-busy", "true");
      expect(screen.getByRole("button", { name: "Keep it" })).toBeDisabled();
    });

    it("shows why the confirmed action failed", async () => {
      const user = userEvent.setup();
      render(
        <AdminActionButton
          label="Decline"
          pendingLabel="Declining…"
          confirm={confirmation}
          onAction={async () => ({
            status: "error",
            message: "This request was already answered.",
          })}
        />,
      );

      await user.click(screen.getByRole("button", { name: "Decline" }));
      await user.click(screen.getByRole("button", { name: "Decline request" }));

      expect(await screen.findByRole("alert")).toHaveTextContent(
        "This request was already answered.",
      );
      expect(screen.queryByRole("alertdialog")).not.toBeInTheDocument();
    });
  });
});
