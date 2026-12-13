import { render, screen, within } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { PaymentRequestDetails } from "@/components/portal/payment-request-details";
import { aPaymentRequest, aWorkItem } from "@/tests/support/portal-fixtures";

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

  it("says tax may be added while the request is still due", () => {
    render(<PaymentRequestDetails request={aPaymentRequest()} />);

    expect(
      screen.getByText("Any sales tax that applies is added at checkout."),
    ).toBeInTheDocument();
  });

  it("shows the subtotal, tax and what Stripe charged once paid", () => {
    render(
      <PaymentRequestDetails
        request={aPaymentRequest({
          status: "paid",
          paidAt: new Date("2026-10-27T15:00:00.000Z"),
          paidAmount: 214000,
        })}
      />,
    );

    const rows = screen.getAllByRole("row");
    expect(within(rows[3]!).getByText("Subtotal")).toBeInTheDocument();
    expect(within(rows[3]!).getByText("$2,000")).toBeInTheDocument();
    expect(within(rows[4]!).getByText("Sales tax")).toBeInTheDocument();
    expect(within(rows[4]!).getByText("$140")).toBeInTheDocument();
    expect(within(rows[5]!).getByText("Total paid")).toBeInTheDocument();
    expect(within(rows[5]!).getByText("$2,140")).toBeInTheDocument();
    expect(screen.queryByText(/added at checkout/)).not.toBeInTheDocument();
  });

  it("shows one total paid when no tax applied", () => {
    render(
      <PaymentRequestDetails
        request={aPaymentRequest({ status: "paid", paidAmount: 200000 })}
      />,
    );

    expect(screen.queryByText("Sales tax")).not.toBeInTheDocument();
    expect(screen.getByText("Total paid")).toBeInTheDocument();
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

  it("says when the studio recorded a request as paid", () => {
    render(
      <PaymentRequestDetails
        request={aPaymentRequest({
          status: "paid",
          source: "manual",
          paidAt: new Date("2025-03-14T00:00:00.000Z"),
        })}
      />,
    );

    expect(screen.getByText("Recorded by the studio")).toBeInTheDocument();
  });

  it("lists the changes the request covers, each with its type", () => {
    render(
      <PaymentRequestDetails
        request={aPaymentRequest({ workItemIds: ["wi_1", "wi_2"] })}
        workItems={[
          aWorkItem({ id: "wi_1", kind: "feature", where: "Booking page" }),
          aWorkItem({ id: "wi_2", kind: "bug", where: "Contact form" }),
        ]}
      />,
    );

    const covered = within(
      screen.getByRole("list", { name: "Changes this request covers" }),
    ).getAllByRole("listitem");
    expect(covered).toHaveLength(2);
    expect(covered[0]).toHaveTextContent("Booking page");
    expect(covered[0]).toHaveTextContent("Feature");
    expect(covered[1]).toHaveTextContent("Contact form");
    expect(covered[1]).toHaveTextContent("Bug");
  });

  it("has no changes section for a request without work items", () => {
    render(<PaymentRequestDetails request={aPaymentRequest()} />);

    expect(
      screen.queryByRole("list", { name: "Changes this request covers" }),
    ).not.toBeInTheDocument();
  });
});
