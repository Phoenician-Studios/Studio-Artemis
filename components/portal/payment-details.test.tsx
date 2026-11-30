import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { PaymentDetails } from "@/components/portal/payment-details";
import { aPayment } from "@/tests/support/portal-fixtures";

describe("PaymentDetails", () => {
  it("shows what the payment was for, its amount, date and status", () => {
    render(<PaymentDetails payment={aPayment()} />);

    expect(screen.getByText("Project deposit")).toBeInTheDocument();
    expect(screen.getByText("$2,500")).toBeInTheDocument();
    expect(screen.getByText("Oct 22, 2026")).toBeInTheDocument();
    expect(screen.getByText("Paid")).toBeInTheDocument();
  });
});
