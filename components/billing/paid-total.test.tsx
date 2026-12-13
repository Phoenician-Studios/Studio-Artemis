import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { PaidTotal } from "@/components/billing/paid-total";
import { aPayment } from "@/tests/support/portal-fixtures";

describe("PaidTotal", () => {
  it("adds Stripe and recorded payments that went through", () => {
    render(
      <PaidTotal
        payments={[
          aPayment({ amount: 100000 }),
          aPayment({ amount: 50000, source: "manual" }),
          aPayment({ amount: 99900, status: "pending" }),
        ]}
      />,
    );

    expect(screen.getByText("Paid to date")).toBeVisible();
    expect(screen.getByText("$1,500")).toBeVisible();
  });

  it("keeps each currency apart", () => {
    render(
      <PaidTotal
        payments={[
          aPayment({ amount: 100000 }),
          aPayment({ amount: 5000, currency: "eur", source: "manual" }),
        ]}
      />,
    );

    expect(screen.getByText("$1,000 + €50.00")).toBeVisible();
  });

  it("shows nothing paid yet as zero", () => {
    render(<PaidTotal payments={[]} />);

    expect(screen.getByText("$0")).toBeVisible();
  });
});
