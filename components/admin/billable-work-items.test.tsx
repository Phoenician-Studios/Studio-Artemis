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
  listed = items,
  billingStates = new Map() as WorkItemBillingStates,
  onBill = vi.fn<CreatePaymentRequest>(async () => ({
    status: "success",
    url: "https://studio.test/portal/payments/pr_1",
  })),
} = {}) => {
  const user = userEvent.setup();
  render(
    <BillableWorkItems
      items={listed}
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

  it("bills the selected items together, priced one line each", async () => {
    const { user, onBill, select } = renderItems();

    await select("Menu");
    await select("Header");
    await user.click(screen.getByRole("button", { name: "Bill selected (2)" }));

    const dialog = screen.getByRole("dialog", { name: "Request a payment" });
    await user.click(
      within(dialog).getByRole("radio", { name: "A price per change" }),
    );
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

  it("selects every item not yet billed at once, and clears them again", async () => {
    const { user } = renderItems({
      billingStates: new Map([
        ["wi_3", { status: "billed", paymentRequestId: "pr_1" }],
      ]),
    });
    const selectAll = screen.getByRole("checkbox", { name: "Select all (2)" });

    await user.click(selectAll);
    expect(
      screen.getByRole("button", { name: "Bill selected (2)" }),
    ).toBeEnabled();

    await user.click(selectAll);
    expect(
      screen.getByRole("button", { name: "Bill selected (0)" }),
    ).toBeDisabled();
  });

  it("selects the items of an uploaded sheet, to bill them as one package", async () => {
    const importedAt = new Date("2026-12-09T15:00:00.000Z");
    const { user, onBill } = renderItems({
      listed: [
        ...items,
        aWorkItem({
          id: "wi_4",
          order: 4,
          importId: "imp_1",
          createdAt: importedAt,
        }),
        aWorkItem({
          id: "wi_5",
          order: 5,
          importId: "imp_1",
          createdAt: importedAt,
        }),
      ],
    });

    await user.click(
      screen.getByRole("button", {
        name: "Select sheet uploaded Dec 9, 2026 (2)",
      }),
    );
    await user.click(screen.getByRole("button", { name: "Bill selected (2)" }));
    const dialog = screen.getByRole("dialog", { name: "Request a payment" });
    await user.type(within(dialog).getByLabelText("Amount 1 (USD)"), "500");
    await user.click(
      within(dialog).getByRole("button", { name: "Send request" }),
    );

    expect(onBill).toHaveBeenCalledWith(
      expect.objectContaining({
        items: [{ description: "Package of 2 changes", amount: "500" }],
        workItemIds: ["wi_4", "wi_5"],
      }),
    );
  });

  it("offers no sheet once its items are all billed", () => {
    renderItems({
      listed: [aWorkItem({ id: "wi_4", importId: "imp_1" })],
      billingStates: new Map([
        ["wi_4", { status: "paid", paymentRequestId: "pr_1" }],
      ]),
    });

    expect(
      screen.queryByRole("button", { name: /Select sheet/ }),
    ).not.toBeInTheDocument();
  });

  it("tells apart sheets uploaded the same day by their time", () => {
    const morning = new Date("2026-12-09T09:00:00.000Z");
    const evening = new Date("2026-12-09T18:30:00.000Z");
    renderItems({
      listed: [
        aWorkItem({ id: "wi_4", importId: "imp_1", createdAt: morning }),
        aWorkItem({ id: "wi_5", importId: "imp_2", createdAt: evening }),
      ],
    });

    expect(
      screen.getByRole("button", {
        name: "Select sheet uploaded Dec 9, 2026, 9:00 AM UTC (1)",
      }),
    ).toBeVisible();
    expect(
      screen.getByRole("button", {
        name: "Select sheet uploaded Dec 9, 2026, 6:30 PM UTC (1)",
      }),
    ).toBeVisible();
  });
});
