import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import {
  PaymentRequestStatusBadge,
  PaymentStatusBadge,
  PlanStatusBadge,
  ProjectStatusBadge,
  WorkItemStatusBadge,
} from "@/components/portal/status-badge";

describe("status badges", () => {
  it("describe a request status in client terms", () => {
    render(<ProjectStatusBadge project={{ status: "quoted" }} />);

    expect(screen.getByText("Quote sent")).toHaveAttribute(
      "data-tone",
      "attention",
    );
  });

  it("show where a won project's work stands", () => {
    render(
      <ProjectStatusBadge
        project={{ status: "won", deliveryStatus: "completed" }}
      />,
    );

    expect(screen.getByText("Completed")).toHaveAttribute(
      "data-tone",
      "positive",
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

  it.each([
    ["to_do", "To do", "neutral"],
    ["in_progress", "In progress", "neutral"],
    ["blocked", "Blocked", "negative"],
    ["in_review", "Ready for review", "attention"],
    ["done", "Done", "positive"],
    ["wont_do", "Won't do", "muted"],
  ] as const)(
    "show a %s work item with the sheet's label",
    (status, label, tone) => {
      render(<WorkItemStatusBadge status={status} />);

      expect(screen.getByText(label)).toHaveAttribute("data-tone", tone);
    },
  );
});
