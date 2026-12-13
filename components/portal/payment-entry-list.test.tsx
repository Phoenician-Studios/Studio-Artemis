import { render, screen, within } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { PaymentEntryList } from "@/components/portal/payment-entry-list";
import { aPayment, aPaymentRequest } from "@/tests/support/portal-fixtures";

describe("PaymentEntryList", () => {
  it("links requests and payments to their own pages", () => {
    render(
      <PaymentEntryList
        entries={[
          { kind: "request", request: aPaymentRequest({ id: "pr_1" }) },
          { kind: "payment", payment: aPayment({ id: "cs_1" }) },
        ]}
      />,
    );

    const [request, payment] = screen.getAllByRole("listitem");
    expect(
      within(request).getByRole("link", {
        name: "Homepage design and 1 more service",
      }),
    ).toHaveAttribute("href", "/portal/payments/pr_1");
    expect(within(request).getByText("$2,000")).toBeInTheDocument();
    expect(within(request).getByText("Due")).toBeInTheDocument();
    expect(
      within(payment).getByRole("link", { name: "Project deposit" }),
    ).toHaveAttribute("href", "/portal/payments/cs_1");
    expect(within(payment).getByText("Paid")).toBeInTheDocument();
  });

  it("labels a payment the studio recorded", () => {
    render(
      <PaymentEntryList
        entries={[
          {
            kind: "payment",
            payment: aPayment({
              id: "pay_manual",
              description: "Bank transfer",
              checkoutSessionId: null,
              paymentIntentId: null,
              source: "manual",
            }),
          },
        ]}
      />,
    );

    const [payment] = screen.getAllByRole("listitem");
    expect(within(payment).getByText(/Recorded by the studio/)).toBeVisible();
  });

  it("labels a request the studio recorded as paid", () => {
    render(
      <PaymentEntryList
        entries={[
          {
            kind: "request",
            request: aPaymentRequest({ status: "paid", source: "manual" }),
          },
        ]}
      />,
    );

    const [request] = screen.getAllByRole("listitem");
    expect(within(request).getByText(/Recorded by the studio/)).toBeVisible();
    expect(within(request).getByText("Paid")).toBeVisible();
  });

  it("offers Stripe's receipt for what was paid through Stripe", () => {
    render(
      <PaymentEntryList
        entries={[
          {
            kind: "request",
            request: aPaymentRequest({ id: "pr_paid", status: "paid" }),
          },
          { kind: "request", request: aPaymentRequest({ id: "pr_due" }) },
          { kind: "payment", payment: aPayment({ id: "cs_1" }) },
          {
            kind: "payment",
            payment: aPayment({
              id: "pay_manual",
              checkoutSessionId: null,
              paymentIntentId: null,
              source: "manual",
            }),
          },
        ]}
      />,
    );

    const [paid, due, payment, manual] = screen.getAllByRole("listitem");
    expect(
      within(paid).getByRole("link", { name: "Download receipt" }),
    ).toHaveAttribute("href", "/portal/payments/pr_paid/receipt");
    expect(
      within(payment).getByRole("link", { name: "Download receipt" }),
    ).toHaveAttribute("href", "/portal/payments/cs_1/receipt");
    expect(
      within(due).queryByRole("link", { name: "Download receipt" }),
    ).not.toBeInTheDocument();
    expect(
      within(manual).queryByRole("link", { name: "Download receipt" }),
    ).not.toBeInTheDocument();
  });

  it("says so when there is nothing yet", () => {
    render(<PaymentEntryList entries={[]} />);

    expect(
      screen.getByRole("heading", { name: "No payments yet" }),
    ).toBeInTheDocument();
  });
});
