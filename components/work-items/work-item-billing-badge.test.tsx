import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { WorkItemBillingBadge } from "@/components/work-items/work-item-billing-badge";

describe("WorkItemBillingBadge", () => {
  it("labels a work item's billing", () => {
    render(
      <>
        <WorkItemBillingBadge status="billed" />
        <WorkItemBillingBadge status="paid" />
      </>,
    );

    expect(screen.getByText("Awaiting payment")).toBeInTheDocument();
    expect(screen.getByText("Paid")).toBeInTheDocument();
    expect(screen.queryByRole("link")).not.toBeInTheDocument();
  });

  it("links to the payment request when given one", () => {
    render(
      <WorkItemBillingBadge
        status="billed"
        href="/portal/payments/pr_1"
        linkLabel="Awaiting payment: see the payment request for Home"
      />,
    );

    expect(
      screen.getByRole("link", {
        name: "Awaiting payment: see the payment request for Home",
      }),
    ).toHaveAttribute("href", "/portal/payments/pr_1");
  });
});
