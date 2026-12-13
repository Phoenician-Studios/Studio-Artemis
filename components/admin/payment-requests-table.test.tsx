import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { PaymentRequestsTable } from "@/components/admin/payment-requests-table";
import type { ActionResult } from "@/lib/types/action-result";
import { aPaymentRequest } from "@/tests/support/portal-fixtures";

describe("PaymentRequestsTable", () => {
  it("itemises each request and cancels only open ones", async () => {
    const cancel = vi.fn(async (): Promise<ActionResult> => ({
      status: "success",
    }));
    const cancelFor = vi.fn(() => cancel);
    render(
      <PaymentRequestsTable
        requests={[
          aPaymentRequest({ id: "pr_open" }),
          aPaymentRequest({
            id: "pr_paid",
            status: "paid",
            items: [{ description: "Hosting", amount: 12000 }],
            amount: 12000,
          }),
        ]}
        cancelFor={cancelFor}
        emptyMessage="None yet."
      />,
    );

    const [, open, paid] = screen.getAllByRole("row");
    expect(within(open!).getByText("Booking integration ·")).toBeVisible();
    expect(within(open!).getByText("Awaiting payment")).toBeVisible();
    expect(within(paid!).getByText("Paid")).toBeVisible();
    expect(within(paid!).queryByRole("button")).not.toBeInTheDocument();

    await userEvent.click(
      within(open!).getByRole("button", {
        name: "Cancel the request for Homepage design and 1 more service",
      }),
    );
    expect(cancel).not.toHaveBeenCalled();
    expect(
      screen.getByRole("alertdialog", { name: "Cancel this payment request?" }),
    ).toBeVisible();

    await userEvent.click(
      screen.getByRole("button", { name: "Cancel request" }),
    );
    expect(cancelFor).toHaveBeenCalledWith("pr_open");
    expect(cancel).toHaveBeenCalled();
  });

  it("says how many changes a bundled request bills", () => {
    render(
      <PaymentRequestsTable
        requests={[aPaymentRequest({ workItemIds: ["wi_1", "wi_2", "wi_3"] })]}
        cancelFor={vi.fn()}
        emptyMessage="None yet."
      />,
    );

    expect(screen.getByText("Covers 3 changes")).toBeVisible();
  });

  it("explains an empty list", () => {
    render(
      <PaymentRequestsTable
        requests={[]}
        cancelFor={vi.fn()}
        emptyMessage="None yet."
      />,
    );

    expect(screen.getByText("None yet.")).toBeVisible();
  });

  it("marks a request the studio recorded and offers every row an edit", () => {
    render(
      <PaymentRequestsTable
        requests={[
          aPaymentRequest({
            id: "pr_manual",
            status: "paid",
            source: "manual",
          }),
        ]}
        cancelFor={vi.fn()}
        editing={{ projects: [], saveFor: vi.fn() }}
        emptyMessage="None yet."
      />,
    );

    const [, manual] = screen.getAllByRole("row");
    expect(within(manual!).getByText("Recorded by the studio")).toBeVisible();
    expect(
      within(manual!).getByRole("button", {
        name: "Edit the request for Homepage design and 1 more service",
      }),
    ).toBeVisible();
  });
});
