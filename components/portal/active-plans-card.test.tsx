import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { ActivePlansCard } from "@/components/portal/active-plans-card";
import { aSubscription } from "@/tests/support/portal-fixtures";

describe("ActivePlansCard", () => {
  it("shows the plan, its status and when the period ends", () => {
    render(
      <ActivePlansCard
        plans={[aSubscription({ plan: "care_essential", status: "active" })]}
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

  it("lists every plan the client holds", () => {
    render(
      <ActivePlansCard
        plans={[
          aSubscription({ id: "sub_care", plan: "care_pro" }),
          aSubscription({ id: "sub_ai", plan: "ai_assistant" }),
        ]}
      />,
    );

    expect(screen.getAllByRole("listitem")).toHaveLength(2);
    expect(screen.getByText("Care Pro")).toBeInTheDocument();
    expect(screen.getByText("AI Assistant")).toBeInTheDocument();
  });

  it("says when a plan in trouble ends instead of renewing", () => {
    render(<ActivePlansCard plans={[aSubscription({ status: "past_due" })]} />);

    expect(screen.getByText("Past due")).toBeInTheDocument();
    expect(screen.getByText("Period ends Dec 1, 2026")).toBeInTheDocument();
  });

  it("offers the plans when the client has none", () => {
    render(
      <ActivePlansCard
        plans={[]}
        action={<a href="/portal/billing">See plans</a>}
      />,
    );

    expect(screen.getByText("No monthly plan")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "See plans" })).toBeInTheDocument();
  });
});
