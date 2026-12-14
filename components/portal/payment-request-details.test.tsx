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
    expect(screen.getAllByRole("button", { name: "Pay $2,000" })).toHaveLength(
      2,
    );
  });

  it("offers Pay at the top and the bottom of a due request", () => {
    render(
      <PaymentRequestDetails
        request={aPaymentRequest()}
        action={<button type="button">Pay $2,000</button>}
      />,
    );

    const buttons = screen.getAllByRole("button", { name: "Pay $2,000" });
    const total = screen.getByText("Total");
    expect(buttons).toHaveLength(2);
    // The top one comes before the services, the bottom one after them.
    expect(buttons[0]?.compareDocumentPosition(total)).toBe(
      Node.DOCUMENT_POSITION_FOLLOWING,
    );
    expect(buttons[1]?.compareDocumentPosition(total)).toBe(
      Node.DOCUMENT_POSITION_PRECEDING,
    );
  });

  it("keeps a paid request's receipt link at the bottom only", () => {
    render(
      <PaymentRequestDetails
        request={aPaymentRequest({
          status: "paid",
          paidAt: new Date("2026-10-27T15:00:00.000Z"),
        })}
        action={<a href="/receipt">Receipt</a>}
      />,
    );

    expect(screen.getAllByRole("link", { name: "Receipt" })).toHaveLength(1);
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

  it("lists the changes the request covers, with what each one changes", () => {
    render(
      <PaymentRequestDetails
        request={aPaymentRequest({ workItemIds: ["wi_1", "wi_2", "wi_3"] })}
        workItems={[
          aWorkItem({
            id: "wi_1",
            kind: "feature",
            where: "Booking page",
            change: "Add a calendar.",
          }),
          aWorkItem({
            id: "wi_2",
            kind: "bug",
            where: "Contact form",
            change: "Fix the send button.",
          }),
          aWorkItem({
            id: "wi_3",
            kind: "other",
            where: "Footer",
            change: "Tidy the links.",
          }),
        ]}
      />,
    );

    const covered = within(
      screen.getByRole("list", { name: "Changes this request covers" }),
    ).getAllByRole("listitem");
    expect(covered).toHaveLength(3);
    expect(covered[0]).toHaveTextContent("Booking page");
    expect(covered[0]).toHaveTextContent("Add a calendar.");
    expect(within(covered[0]!).getByText("Feature")).toBeInTheDocument();
    expect(within(covered[1]!).getByText("Bug")).toBeInTheDocument();
    // "Other" says nothing about the change, so it isn't shown.
    expect(covered[2]).toHaveTextContent("Tidy the links.");
    expect(covered[2]).not.toHaveTextContent("Other");
  });

  it("has no changes section for a request without work items", () => {
    render(<PaymentRequestDetails request={aPaymentRequest()} />);

    expect(
      screen.queryByRole("list", { name: "Changes this request covers" }),
    ).not.toBeInTheDocument();
  });
});
