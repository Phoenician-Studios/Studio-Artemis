import { render, screen, within } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { RequestPayments } from "@/components/admin/request-payments";
import { buildRequestPayment } from "@/tests/support/billing-fixtures";

const recorded = buildRequestPayment({
  id: "pay_manual",
  checkoutSessionId: null,
  description: "Bank transfer",
  note: "Bank transfer",
  amount: 50000,
  currency: "eur",
  status: "paid",
  source: "manual",
});

const manualPaymentActions = {
  editFor: vi.fn(() => vi.fn(async () => ({ status: "success" as const }))),
  deleteFor: vi.fn(() => vi.fn(async () => ({ status: "success" as const }))),
};

describe("RequestPayments", () => {
  it("lists each payment with its amount and status", () => {
    render(
      <RequestPayments
        payments={[
          buildRequestPayment(),
          buildRequestPayment({
            id: "cs_2",
            description: "Final invoice",
            amount: 237550,
            status: "paid",
          }),
        ]}
      />,
    );

    const [, first, second] = screen.getAllByRole("row");
    expect(within(first!).getByText("Project deposit (50%)")).toBeVisible();
    expect(first).toHaveTextContent("$2,375");
    expect(within(first!).getByText("Awaiting payment")).toBeVisible();
    expect(within(first!).getByText("Oct 2, 2026")).toBeVisible();
    expect(second).toHaveTextContent("$2,375.50");
    expect(within(second!).getByText("Paid")).toBeVisible();
  });

  it("marks a payment the studio recorded and shows its currency", () => {
    render(<RequestPayments payments={[recorded]} />);

    const [, row] = screen.getAllByRole("row");
    expect(within(row!).getByText("Recorded by the studio")).toBeVisible();
    expect(row).toHaveTextContent("€500.00");
  });

  it("offers edit and delete on recorded payments only", () => {
    render(
      <RequestPayments
        payments={[recorded, buildRequestPayment()]}
        manualPaymentActions={manualPaymentActions}
      />,
    );

    const [, manualRow, stripeRow] = screen.getAllByRole("row");
    expect(
      within(manualRow!).getByRole("button", { name: /Edit payment/ }),
    ).toBeVisible();
    expect(
      within(manualRow!).getByRole("button", { name: /Delete payment/ }),
    ).toBeVisible();
    expect(within(stripeRow!).queryByRole("button")).not.toBeInTheDocument();
    expect(manualPaymentActions.editFor).toHaveBeenCalledWith("pay_manual");
    expect(manualPaymentActions.deleteFor).toHaveBeenCalledWith("pay_manual");
  });

  it("offers no actions where payments are only listed", () => {
    render(<RequestPayments payments={[recorded]} />);

    expect(screen.queryByRole("button")).not.toBeInTheDocument();
  });

  it("says when nothing has been requested yet", () => {
    render(<RequestPayments payments={[]} />);

    expect(screen.queryByRole("table")).not.toBeInTheDocument();
    expect(screen.getByText(/No payments requested yet/)).toBeVisible();
  });
});
