import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import {
  DemoGrantStateBadge,
  DemoRequestStatusBadge,
  PaymentRequestStatusBadge,
  PaymentStatusBadge,
  RequestStatusBadge,
  SubscriptionRequestStatusBadge,
  WorkItemBillingBadge,
} from "@/components/admin/status-badges";

describe("status badges", () => {
  it("labels a request status", () => {
    render(<RequestStatusBadge status="quoted" />);

    expect(screen.getByText("Quoted")).toBeInTheDocument();
  });

  it("labels a payment status", () => {
    render(<PaymentStatusBadge status="pending" />);

    expect(screen.getByText("Awaiting payment")).toBeInTheDocument();
  });

  it("labels a work item's billing", () => {
    render(
      <>
        <WorkItemBillingBadge status="billed" />
        <WorkItemBillingBadge status="paid" />
      </>,
    );

    expect(screen.getByText("Awaiting payment")).toBeInTheDocument();
    expect(screen.getByText("Paid")).toBeInTheDocument();
  });

  it("labels a payment request status", () => {
    render(<PaymentRequestStatusBadge status="open" />);

    expect(screen.getByText("Awaiting payment")).toBeInTheDocument();
  });

  it("labels a subscription request status", () => {
    render(<SubscriptionRequestStatusBadge status="open" />);

    expect(screen.getByText("Pending")).toBeInTheDocument();
  });

  it("labels a demo request status", () => {
    render(<DemoRequestStatusBadge status="pending" />);

    expect(screen.getByText("Pending")).toBeInTheDocument();
  });

  it("labels a demo grant state", () => {
    render(<DemoGrantStateBadge state="revoked" />);

    expect(screen.getByText("Revoked")).toBeInTheDocument();
  });
});
