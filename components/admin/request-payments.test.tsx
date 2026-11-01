import { render, screen, within } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { RequestPayments } from "@/components/admin/request-payments";
import { buildRequestPayment } from "@/tests/support/billing-fixtures";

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
    expect(within(first!).getByText("$2,375")).toBeVisible();
    expect(within(first!).getByText("Awaiting payment")).toBeVisible();
    expect(within(first!).getByText("Oct 2, 2026")).toBeVisible();
    expect(within(second!).getByText("$2,375.50")).toBeVisible();
    expect(within(second!).getByText("Paid")).toBeVisible();
  });

  it("says when nothing has been requested yet", () => {
    render(<RequestPayments payments={[]} />);

    expect(screen.queryByRole("table")).not.toBeInTheDocument();
    expect(screen.getByText(/No payments requested yet/)).toBeVisible();
  });
});
