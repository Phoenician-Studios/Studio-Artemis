import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeAll, describe, expect, it, vi } from "vitest";
import {
  AdminWorkItemsTable,
  type WorkItemActions,
} from "@/components/admin/admin-work-items-table";
import type { ActionResult } from "@/lib/types/action-result";
import type { WorkItemBillingStates } from "@/lib/work-items/billing-state";
import { aWorkItem } from "@/tests/support/portal-fixtures";

// Radix Select relies on browser APIs jsdom leaves out.
beforeAll(() => {
  Element.prototype.hasPointerCapture = () => false;
  Element.prototype.releasePointerCapture = () => undefined;
  Element.prototype.scrollIntoView = () => undefined;
});

const saved = async (): Promise<ActionResult> => ({ status: "success" });

const anActions = (): WorkItemActions => ({
  updateWorkItemStatus: vi.fn(saved),
  updateWorkItem: vi.fn(saved),
  deleteWorkItem: vi.fn(saved),
});

const items = [
  aWorkItem(),
  aWorkItem({ id: "wi_2", order: 2, where: "Pricing", status: "blocked" }),
];

const renderTable = (actions = anActions()) => {
  const user = userEvent.setup();
  render(
    <AdminWorkItemsTable
      items={items}
      label="Work items for Ada"
      emptyMessage="No work items yet."
      actions={actions}
    />,
  );
  const table = screen.getByRole("table", { name: "Work items for Ada" });
  return { user, actions, table };
};

describe("AdminWorkItemsTable", () => {
  it("keeps the sheet's columns, with a status picker per item", () => {
    const { table } = renderTable();

    expect(
      within(table)
        .getAllByRole("columnheader")
        .map((header) => header.textContent),
    ).toEqual([
      "Order",
      "Priority",
      "Status",
      "Type",
      "Where",
      "Exact change",
      "Done when / dependency",
      "Actions",
    ]);
    expect(
      within(table).getByRole("combobox", { name: "Status of Pricing" }),
    ).toHaveTextContent("Blocked");
  });

  it("saves a status as soon as the admin picks it", async () => {
    const { user, actions, table } = renderTable();

    await user.click(
      within(table).getByRole("combobox", { name: "Status of Pricing" }),
    );
    await user.click(await screen.findByRole("option", { name: "Done" }));

    expect(actions.updateWorkItemStatus).toHaveBeenCalledWith("wi_2", "done");
  });

  it("edits an item in a dialog that closes once saved", async () => {
    const { user, actions, table } = renderTable();

    await user.click(
      within(table).getByRole("button", { name: "Edit Pricing" }),
    );
    const dialog = screen.getByRole("dialog", { name: "Edit work item" });
    expect(within(dialog).getByLabelText("Order")).toHaveValue("2");
    await user.clear(within(dialog).getByLabelText("Where"));
    await user.type(within(dialog).getByLabelText("Where"), "Pricing page");
    await user.click(
      within(dialog).getByRole("button", { name: "Save changes" }),
    );

    expect(actions.updateWorkItem).toHaveBeenCalledWith(
      "wi_2",
      expect.objectContaining({ where: "Pricing page", order: "2" }),
    );
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  });

  it("asks before deleting an item", async () => {
    const { user, actions, table } = renderTable();

    await user.click(
      within(table).getByRole("button", { name: "Delete Pricing" }),
    );
    const confirm = screen.getByRole("alertdialog", {
      name: "Delete this work item?",
    });
    await user.click(within(confirm).getByRole("button", { name: "Keep it" }));
    expect(actions.deleteWorkItem).not.toHaveBeenCalled();

    await user.click(
      within(table).getByRole("button", { name: "Delete Pricing" }),
    );
    await user.click(
      within(
        screen.getByRole("alertdialog", { name: "Delete this work item?" }),
      ).getByRole("button", { name: "Delete item" }),
    );

    expect(actions.deleteWorkItem).toHaveBeenCalledWith("wi_2");
  });

  it("explains an empty list", () => {
    render(
      <AdminWorkItemsTable
        items={[]}
        label="Work items for Ada"
        emptyMessage="No work items yet."
        actions={anActions()}
      />,
    );

    expect(screen.getByText("No work items yet.")).toBeVisible();
    expect(screen.queryByRole("table")).not.toBeInTheDocument();
  });

  describe("billing", () => {
    const billingStates: WorkItemBillingStates = new Map([
      ["wi_2", { status: "billed", paymentRequestId: "pr_1" }],
      ["wi_3", { status: "paid", paymentRequestId: "pr_2" }],
    ]);
    const billingItems = [
      ...items,
      aWorkItem({ id: "wi_3", order: 3, where: "Footer" }),
    ];

    const renderBilling = (canSelectMore = true) => {
      const selection = {
        isSelected: (id: string) => id === "selected",
        canSelectMore,
        onSelectedChange: vi.fn(),
      };
      render(
        <AdminWorkItemsTable
          items={billingItems}
          label="Work items for Ada"
          emptyMessage="No work items yet."
          actions={anActions()}
          billingStates={billingStates}
          selection={selection}
        />,
      );
      const table = screen.getByRole("table", { name: "Work items for Ada" });
      return { selection, table };
    };

    it("badges billed and paid items, which can't be selected", () => {
      const { table } = renderBilling();

      expect(within(table).getByText("Awaiting payment")).toBeVisible();
      expect(within(table).getByText("Paid")).toBeVisible();
      expect(
        within(table)
          .getAllByRole("checkbox")
          .map((box) => box.getAttribute("aria-label")),
      ).toEqual(["Select Home + Services to bill"]);
    });

    it("selects an unbilled item", async () => {
      const { selection, table } = renderBilling();

      await userEvent.click(
        within(table).getByRole("checkbox", {
          name: "Select Home + Services to bill",
        }),
      );

      expect(selection.onSelectedChange).toHaveBeenCalledWith("wi_1", true);
    });

    it("stops more items being selected at the request's limit", () => {
      const { table } = renderBilling(false);

      expect(
        within(table).getByRole("checkbox", {
          name: "Select Home + Services to bill",
        }),
      ).toBeDisabled();
    });

    it("keeps billed and paid items from being deleted, and says why", () => {
      const { table } = renderBilling();

      expect(
        within(table).getByRole("button", { name: "Delete Pricing" }),
      ).toHaveAccessibleDescription(
        "Billed: cancel its payment request to delete it.",
      );
      expect(
        within(table).getByRole("button", { name: "Delete Pricing" }),
      ).toBeDisabled();
      expect(
        within(table).getByRole("button", { name: "Delete Footer" }),
      ).toHaveAccessibleDescription("Paid, so it stays on record.");
      expect(
        within(table).getByRole("button", { name: "Delete Footer" }),
      ).toBeDisabled();
      expect(
        within(table).getByRole("button", { name: "Delete Home + Services" }),
      ).toBeEnabled();
      // Editing a billed item stays open; only deleting would lose the record.
      expect(
        within(table).getByRole("button", { name: "Edit Pricing" }),
      ).toBeEnabled();
    });

    it("keeps a billed card's buttons in one row, with the reason under it", () => {
      renderBilling();
      const cards = screen.getByRole("list", { name: "Work items for Ada" });
      const card = within(cards)
        .getAllByRole("listitem")
        .find((item) => within(item).queryByText("Pricing"));
      if (!card) throw new Error("No card for Pricing");

      const edit = within(card).getByRole("button", { name: "Edit Pricing" });
      const remove = within(card).getByRole("button", {
        name: "Delete Pricing",
      });
      const reason = within(card).getByText(
        "Billed: cancel its payment request to delete it.",
      );
      const row = edit.parentElement;
      expect(remove.parentElement).toBe(row);
      expect(row).not.toContainElement(reason);
      expect(row?.nextElementSibling).toBe(reason);
    });

    it("leaves the select column off without a selection", () => {
      const { table } = renderTable();

      expect(within(table).queryByRole("checkbox")).not.toBeInTheDocument();
    });
  });
});
