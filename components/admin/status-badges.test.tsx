import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import {
  DeliveryStatusBadge,
  DemoGrantStateBadge,
  DemoRequestStatusBadge,
  PaymentRequestStatusBadge,
  PaymentStatusBadge,
  RequestStatusBadge,
  SubscriptionRequestStatusBadge,
} from "@/components/admin/status-badges";

describe("status badges", () => {
  it("labels a request status", () => {
    render(<RequestStatusBadge status="quoted" />);

    expect(screen.getByText("Quoted")).toBeInTheDocument();
  });

  it("labels a delivery status", () => {
    render(<DeliveryStatusBadge status="on_hold" />);

    expect(screen.getByText("On hold")).toBeInTheDocument();
  });

  it("labels a payment status", () => {
    render(<PaymentStatusBadge status="pending" />);

    expect(screen.getByText("Awaiting payment")).toBeInTheDocument();
  });

  it("labels a payment request status", () => {
    render(<PaymentRequestStatusBadge status="open" />);

    expect(screen.getByText("Awaiting payment")).toBeInTheDocument();
  });

  it("labels a subscription request status", () => {
    render(<SubscriptionRequestStatusBadge status="open" source="stripe" />);

    expect(screen.getByText("Pending")).toBeInTheDocument();
  });

  it("labels a plan the studio recorded as active or ended", () => {
    render(
      <>
        <SubscriptionRequestStatusBadge status="paid" source="manual" />
        <SubscriptionRequestStatusBadge status="canceled" source="manual" />
      </>,
    );

    expect(screen.getByText("Active")).toBeInTheDocument();
    expect(screen.getByText("Ended")).toBeInTheDocument();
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
