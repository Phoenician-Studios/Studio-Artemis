import { render, screen, within } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { PaymentRequestDetails } from "@/components/portal/payment-request-details";
import { aPaymentRequest } from "@/tests/support/portal-fixtures";

describe("PaymentRequestDetails", () => {
  it("lists each service with its amount and the total", () => {
    render(
      <PaymentRequestDetails
        request={aPaymentRequest({ note: "Due before kickoff." })}
        action={<button type="button">Pay $2,000</button>}
      />,
    );

    const rows = screen.getAllByRole("row");
    expect(within(rows[1]!).getByText("Homepage design")).toBeInTheDocument();
    expect(within(rows[1]!).getByText("$1,200")).toBeInTheDocument();
    expect(within(rows[2]!).getByText("$800")).toBeInTheDocument();
    expect(within(rows[3]!).getByText("Total")).toBeInTheDocument();
    expect(within(rows[3]!).getByText("$2,000")).toBeInTheDocument();
    expect(screen.getByText("Due before kickoff.")).toBeInTheDocument();
    expect(screen.getByText("Due")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Pay $2,000" })).toBeVisible();
  });

  it("shows when a paid request was paid", () => {
    render(
      <PaymentRequestDetails
        request={aPaymentRequest({
          status: "paid",
          paidAt: new Date("2026-10-27T15:00:00.000Z"),
        })}
      />,
    );

    expect(screen.getByText("Paid", { selector: "dt" })).toBeInTheDocument();
    expect(screen.getByText("Oct 27, 2026")).toBeInTheDocument();
    expect(screen.queryByRole("button")).not.toBeInTheDocument();
  });
});
