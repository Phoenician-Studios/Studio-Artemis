import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import {
  PaymentRequestStatusBadge,
  PaymentStatusBadge,
  PlanStatusBadge,
  RequestStatusBadge,
} from "@/components/portal/status-badge";

describe("status badges", () => {
  it("describe a request status in client terms", () => {
    render(<RequestStatusBadge status="quoted" />);

    expect(screen.getByText("Quote sent")).toHaveAttribute(
      "data-tone",
      "attention",
    );
  });

  it("mark a payment request the client still owes as needing attention", () => {
    render(<PaymentRequestStatusBadge status="open" />);

    expect(screen.getByText("Due")).toHaveAttribute("data-tone", "attention");
  });

  it("mark a paid payment as positive and a failed one as negative", () => {
    render(
      <>
        <PaymentStatusBadge status="paid" />
        <PaymentStatusBadge status="failed" />
      </>,
    );

    expect(screen.getByText("Paid")).toHaveAttribute("data-tone", "positive");
    expect(screen.getByText("Failed")).toHaveAttribute("data-tone", "negative");
  });

  it("spell out a subscription status", () => {
    render(<PlanStatusBadge status="past_due" />);

    expect(screen.getByText("Past due")).toHaveAttribute(
      "data-tone",
      "negative",
    );
  });
});
