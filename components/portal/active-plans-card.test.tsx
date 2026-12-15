import { render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { ActivePlansCard } from "@/components/portal/active-plans-card";
import {
  aSubscription,
  aSubscriptionRequest,
} from "@/tests/support/portal-fixtures";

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

  it("lets the client change auto pay on each plan when it can be changed", () => {
    const autoPayFor = vi.fn(() => vi.fn());
    render(
      <ActivePlansCard
        plans={[aSubscription({ id: "sub_1", autoPay: false })]}
        autoPayFor={autoPayFor}
      />,
    );

    expect(
      screen.getByRole("checkbox", { name: "Pay automatically each month" }),
    ).not.toBeChecked();
    expect(autoPayFor).toHaveBeenCalledWith("sub_1");
  });

  it("treats a plan stored before auto pay was recorded as paying automatically", () => {
    render(
      <ActivePlansCard plans={[aSubscription()]} autoPayFor={() => vi.fn()} />,
    );

    expect(
      screen.getByRole("checkbox", { name: "Pay automatically each month" }),
    ).toBeChecked();
  });

  it("leaves auto pay off the card where it can't be changed", () => {
    render(<ActivePlansCard plans={[aSubscription()]} />);

    expect(screen.queryByRole("checkbox")).not.toBeInTheDocument();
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

  it("lets the client cancel a plan where it can be canceled", () => {
    const cancelFor = vi.fn(() => vi.fn());
    render(
      <ActivePlansCard
        plans={[aSubscription({ id: "sub_1" })]}
        cancelFor={cancelFor}
      />,
    );

    expect(
      screen.getByRole("button", { name: "Cancel plan" }),
    ).toBeInTheDocument();
    expect(cancelFor).toHaveBeenCalledWith("sub_1");
  });

  it("leaves cancel off the card where plans can't be changed", () => {
    render(<ActivePlansCard plans={[aSubscription()]} />);

    expect(
      screen.queryByRole("button", { name: "Cancel plan" }),
    ).not.toBeInTheDocument();
  });

  it("says when a canceled plan ends and offers no second cancel", () => {
    const periodEnd = new Date("2026-12-01T00:00:00.000Z");
    render(
      <ActivePlansCard
        plans={[
          aSubscription({ currentPeriodEnd: periodEnd, cancelAt: periodEnd }),
        ]}
        cancelFor={() => vi.fn()}
      />,
    );

    expect(screen.getByText("Ends Dec 1, 2026")).toBeInTheDocument();
    expect(
      screen.queryByRole("button", { name: "Cancel plan" }),
    ).not.toBeInTheDocument();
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

  it("shows a plan the studio recorded, with nothing to manage", () => {
    render(
      <ActivePlansCard
        plans={[aSubscription({ plan: "care_pro" })]}
        recordedPlans={[
          aSubscriptionRequest({
            planName: "Hosting",
            monthlyAmount: 4000,
            currency: "gbp",
            status: "paid",
            source: "manual",
            paidAt: new Date("2025-06-01T00:00:00.000Z"),
          }),
        ]}
      />,
    );

    expect(screen.getByText("Monthly plans")).toBeInTheDocument();
    expect(screen.getByText("Hosting")).toBeInTheDocument();
    expect(screen.getByText("£40.00/mo")).toBeInTheDocument();
    expect(
      screen.getByText("Recorded by the studio, since Jun 1, 2025"),
    ).toBeInTheDocument();
  });
});
