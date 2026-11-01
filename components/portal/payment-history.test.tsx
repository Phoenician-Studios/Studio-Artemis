import { render, screen, within } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { PaymentHistory } from "@/components/portal/payment-history";
import { aPayment } from "@/tests/support/portal-fixtures";

describe("PaymentHistory", () => {
  it("lists each payment with its date, amount and status", () => {
    render(
      <PaymentHistory
        payments={[
          aPayment({ id: "cs_1", amount: 250000, status: "paid" }),
          aPayment({
            id: "in_1",
            description: "Care Pro",
            amount: 44950,
            status: "refunded",
            createdAt: new Date("2026-10-01T12:00:00.000Z"),
          }),
        ]}
      />,
    );

    const rows = screen.getAllByRole("row").slice(1);
    expect(rows).toHaveLength(2);
    expect(within(rows[0]).getByText("Project deposit")).toBeInTheDocument();
    expect(within(rows[0]).getByText("$2,500")).toBeInTheDocument();
    expect(within(rows[0]).getByText("Paid")).toBeInTheDocument();
    expect(within(rows[1]).getAllByText("Oct 1, 2026")).not.toHaveLength(0);
    expect(within(rows[1]).getByText("$449.50")).toBeInTheDocument();
    expect(within(rows[1]).getByText("Refunded")).toBeInTheDocument();
  });

  it("explains that payments will show up once there are some", () => {
    render(<PaymentHistory payments={[]} />);

    expect(
      screen.getByRole("heading", { name: "No payments yet" }),
    ).toBeInTheDocument();
    expect(screen.queryByRole("table")).not.toBeInTheDocument();
  });

  it("shows each payment in its own currency", () => {
    render(
      <PaymentHistory
        payments={[aPayment({ amount: 12050, currency: "eur" })]}
      />,
    );

    expect(screen.getByText("€120.50")).toBeInTheDocument();
  });
});
