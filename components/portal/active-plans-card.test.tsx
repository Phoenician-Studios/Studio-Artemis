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

  it("shows a custom plan by the name and price the studio set", () => {
    render(
      <ActivePlansCard
        plans={[
          aSubscription({
            plan: "custom",
            name: "Website care",
            monthlyAmount: 8000,
          }),
        ]}
      />,
    );

    expect(screen.getByText("Website care")).toBeInTheDocument();
    expect(screen.getByText("$80/mo")).toBeInTheDocument();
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

  it("shows what the client actually pays after a price change", () => {
    render(
      <ActivePlansCard
        plans={[
          aSubscription({ plan: "care_essential", monthlyAmount: 14900 }),
        ]}
      />,
    );

    expect(screen.getByText("$149/mo")).toBeInTheDocument();
  });

  it("falls back to the catalog price for plans saved without an amount", () => {
    render(<ActivePlansCard plans={[aSubscription({ plan: "care_pro" })]} />);

    expect(screen.getByText("$99/mo")).toBeInTheDocument();
  });

  it("says when a plan in trouble ends instead of renewing", () => {
    render(<ActivePlansCard plans={[aSubscription({ status: "past_due" })]} />);

    expect(screen.getByText("Past due")).toBeInTheDocument();
    expect(screen.getByText("Period ends Dec 1, 2026")).toBeInTheDocument();
  });

  it("explains there is no plan yet", () => {
    render(
      <ActivePlansCard
        plans={[]}
        action={<a href="/portal/billing">View billing</a>}
      />,
    );

    expect(screen.getByText("No monthly plan")).toBeInTheDocument();
    expect(
      screen.getByRole("link", { name: "View billing" }),
    ).toBeInTheDocument();
  });
});
