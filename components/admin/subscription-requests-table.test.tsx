import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { SubscriptionRequestsTable } from "@/components/admin/subscription-requests-table";
import type { ActionResult } from "@/lib/types/action-result";
import { aSubscriptionRequest } from "@/tests/support/portal-fixtures";

describe("SubscriptionRequestsTable", () => {
  it("shows each plan's status and withdraws only pending ones", async () => {
    const cancel = vi.fn(async (): Promise<ActionResult> => ({
      status: "success",
    }));
    const cancelFor = vi.fn(() => cancel);
    render(
      <SubscriptionRequestsTable
        requests={[
          aSubscriptionRequest({ id: "sr_open" }),
          aSubscriptionRequest({
            id: "sr_paid",
            planName: "AI receptionist",
            status: "paid",
          }),
          aSubscriptionRequest({
            id: "sr_canceled",
            planName: "Hosting",
            status: "canceled",
          }),
        ]}
        cancelFor={cancelFor}
        emptyMessage="None yet."
      />,
    );

    const [, open, paid, canceled] = screen.getAllByRole("row");
    expect(within(open!).getByText("Website care")).toBeVisible();
    expect(within(open!).getAllByText("$49/mo")[0]).toBeInTheDocument();
    expect(within(open!).getByText("Pending")).toBeVisible();
    expect(within(paid!).getByText("Paid")).toBeVisible();
    expect(within(paid!).queryByRole("button")).not.toBeInTheDocument();
    expect(within(canceled!).getByText("Canceled")).toBeVisible();
    expect(within(canceled!).queryByRole("button")).not.toBeInTheDocument();

    await userEvent.click(
      within(open!).getByRole("button", { name: "Withdraw Website care" }),
    );
    expect(cancel).not.toHaveBeenCalled();
    expect(
      screen.getByRole("alertdialog", { name: "Withdraw Website care?" }),
    ).toBeVisible();

    await userEvent.click(
      screen.getByRole("button", { name: "Withdraw plan" }),
    );

    expect(cancelFor).toHaveBeenCalledWith("sr_open");
    expect(cancel).toHaveBeenCalled();
  });

  it("says when there are none", () => {
    render(
      <SubscriptionRequestsTable
        requests={[]}
        cancelFor={vi.fn()}
        emptyMessage="None yet."
      />,
    );

    expect(screen.getByText("None yet.")).toBeVisible();
  });

  it("reads a recorded plan as active and offers an edit", () => {
    render(
      <SubscriptionRequestsTable
        requests={[aSubscriptionRequest({ status: "paid", source: "manual" })]}
        cancelFor={vi.fn()}
        editing={{ projects: [], saveFor: vi.fn() }}
        emptyMessage="None yet."
      />,
    );

    const [, recorded] = screen.getAllByRole("row");
    expect(within(recorded!).getByText("Active")).toBeVisible();
    expect(within(recorded!).getByText("Recorded by the studio")).toBeVisible();
    expect(
      within(recorded!).getByRole("button", { name: "Edit Website care" }),
    ).toBeVisible();
  });
});
