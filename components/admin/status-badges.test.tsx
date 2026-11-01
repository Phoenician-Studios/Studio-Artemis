import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import {
  PaymentStatusBadge,
  RequestStatusBadge,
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
});
