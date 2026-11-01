import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { CurrentPlanCard } from "@/components/portal/current-plan-card";
import { aSubscription } from "@/tests/support/portal-fixtures";

describe("CurrentPlanCard", () => {
  it("shows the plan, its status and when the period ends", () => {
    render(
      <CurrentPlanCard
        plan={aSubscription({ plan: "care_essential", status: "active" })}
        action={<button type="button">Manage billing</button>}
      />,
    );

    expect(screen.getByText("Care Essential")).toBeInTheDocument();
    expect(screen.getByText("Active")).toBeInTheDocument();
    expect(screen.getByText("Renews Dec 1, 2026")).toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: "Manage billing" }),
    ).toBeInTheDocument();
  });

  it("says when a canceling plan ends instead of renewing", () => {
    render(<CurrentPlanCard plan={aSubscription({ status: "past_due" })} />);

    expect(screen.getByText("Past due")).toBeInTheDocument();
    expect(screen.getByText("Period ends Dec 1, 2026")).toBeInTheDocument();
  });

  it("offers the plans when the client has none", () => {
    render(
      <CurrentPlanCard
        plan={undefined}
        action={<a href="/portal/billing">See plans</a>}
      />,
    );

    expect(screen.getByText("No monthly plan")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "See plans" })).toBeInTheDocument();
  });
});
