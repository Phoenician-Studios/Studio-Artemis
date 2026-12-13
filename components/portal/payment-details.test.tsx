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

  it("offers the receipt of a paid payment", () => {
    render(
      <PaymentDetails payment={aPayment({ id: "cs_1", status: "paid" })} />,
    );

    expect(
      screen.getByRole("link", { name: "Download receipt" }),
    ).toHaveAttribute("href", "/portal/payments/cs_1/receipt");
  });

  it.each(["pending", "failed"] as const)(
    "has no receipt while %s",
    (status) => {
      render(<PaymentDetails payment={aPayment({ status })} />);

      expect(
        screen.queryByRole("link", { name: "Download receipt" }),
      ).not.toBeInTheDocument();
    },
  );

  it("says the studio recorded a payment made outside Stripe, with no receipt", () => {
    render(
      <PaymentDetails
        payment={aPayment({
          id: "pay_manual",
          description: "Bank transfer",
          checkoutSessionId: null,
          paymentIntentId: null,
          source: "manual",
        })}
      />,
    );

    expect(screen.getByText("Recorded by the studio")).toBeInTheDocument();
    expect(
      screen.queryByRole("link", { name: "Download receipt" }),
    ).not.toBeInTheDocument();
  });

  it("offers Stripe's receipt for a recorded payment linked to Stripe", () => {
    render(
      <PaymentDetails
        payment={aPayment({
          id: "in_old",
          checkoutSessionId: null,
          paymentIntentId: null,
          invoiceId: "in_old",
          source: "manual",
          stripeReference: "in_old",
        })}
      />,
    );

    expect(screen.getByText("Recorded by the studio")).toBeInTheDocument();
    expect(
      screen.getByRole("link", { name: "Download receipt" }),
    ).toHaveAttribute("href", "/portal/payments/in_old/receipt");
  });
});
