import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import type { WorkItemActions } from "@/components/admin/admin-work-items-table";
import { BillableWorkItems } from "@/components/admin/billable-work-items";
import type { CreatePaymentRequest } from "@/components/admin/payment-request-form";
import type { ActionResult } from "@/lib/types/action-result";
import type { WorkItemBillingStates } from "@/lib/work-items/billing-state";
import { aWorkItem } from "@/tests/support/portal-fixtures";

const saved = async (): Promise<ActionResult> => ({ status: "success" });

const actions: WorkItemActions = {
  updateWorkItemStatus: vi.fn(saved),
  updateWorkItem: vi.fn(saved),
  deleteWorkItem: vi.fn(saved),
};

const items = [
  aWorkItem({
    id: "wi_1",
    where: "Header",
    kind: "feature",
    change: "Add a phone number.",
  }),
  aWorkItem({
    id: "wi_2",
    order: 2,
    where: "Menu",
    kind: "bug",
    change: "Fix the menu on phones.",
  }),
  aWorkItem({ id: "wi_3", order: 3, where: "Footer" }),
];

const renderItems = ({
  billingStates = new Map() as WorkItemBillingStates,
  onBill = vi.fn<CreatePaymentRequest>(async () => ({
    status: "success",
    url: "https://studio.test/portal/payments/pr_1",
  })),
} = {}) => {
  const user = userEvent.setup();
  render(
    <BillableWorkItems
      items={items}
      label="Work items for Ada"
      emptyMessage="No work items yet."
      actions={actions}
      billingStates={billingStates}
      clientName="Ada Lovelace"
      onBill={onBill}
    />,
  );
  const table = screen.getByRole("table", { name: "Work items for Ada" });
  const select = (where: string) =>
    user.click(
      within(table).getByRole("checkbox", { name: `Select ${where} to bill` }),
    );
  return { user, onBill, select };
};

describe("BillableWorkItems", () => {
  it("bills nothing until an item is selected", () => {
    renderItems();

    expect(
      screen.getByRole("button", { name: "Bill selected (0)" }),
    ).toBeDisabled();
  });

  it("bills the selected items together, one prefilled line each", async () => {
    const { user, onBill, select } = renderItems();

    await select("Menu");
    await select("Header");
    await user.click(screen.getByRole("button", { name: "Bill selected (2)" }));

    const dialog = screen.getByRole("dialog", { name: "Request a payment" });
    // In list order, whatever order they were ticked in.
    expect(within(dialog).getByLabelText("Service 1")).toHaveValue(
      "Feature: Add a phone number.",
    );
    expect(within(dialog).getByLabelText("Service 2")).toHaveValue(
      "Bug: Fix the menu on phones.",
    );
    await user.type(within(dialog).getByLabelText("Amount 1 (USD)"), "200");
    await user.type(within(dialog).getByLabelText("Amount 2 (USD)"), "100");
    await user.click(
      within(dialog).getByRole("button", { name: "Send request" }),
    );

    expect(onBill).toHaveBeenCalledWith(
      expect.objectContaining({ workItemIds: ["wi_1", "wi_2"] }),
    );
    expect(await within(dialog).findByLabelText("Payment page")).toBeVisible();
    await user.click(within(dialog).getByRole("button", { name: "Done" }));
    expect(
      screen.getByRole("button", { name: "Bill selected (0)" }),
    ).toBeDisabled();
  });

  it("keeps billed items out of the selection", async () => {
    const { select } = renderItems({
      billingStates: new Map([
        ["wi_3", { status: "billed", paymentRequestId: "pr_1" }],
      ]),
    });

    await select("Header");

    expect(
      screen.queryByRole("checkbox", { name: "Select Footer to bill" }),
    ).not.toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: "Bill selected (1)" }),
    ).toBeEnabled();
  });
});
