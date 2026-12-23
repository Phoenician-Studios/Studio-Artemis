import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { PlanOptions } from "@/components/billing/plan-options";
import type { PlanCheckoutAction } from "@/components/billing/plan-checkout-button";

const checkout: PlanCheckoutAction = async () => ({
  status: "success",
  clientSecret: "cs_secret",
});

describe("PlanOptions", () => {
  it("lists each plan with its price and a subscribe button", () => {
    render(
      <PlanOptions
        plans={[
          {
            id: "care_pro",
            name: "Care Pro",
            description: "Monthly dev hours and reports.",
            monthlyAmount: 9900,
            price: "$449/mo",
            checkout,
          },
          {
            id: "ai_assistant",
            name: "AI Assistant",
            description: "A phone or chat assistant.",
            monthlyAmount: 9900,
            price: "$249/mo + $1,500 setup",
            checkout,
          },
        ]}
      />,
    );

    expect(
      screen.getByRole("heading", { name: "Care Pro" }),
    ).toBeInTheDocument();
    expect(screen.getByText("$249/mo + $1,500 setup")).toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: "Subscribe to AI Assistant" }),
    ).toBeInTheDocument();
  });

  it("marks the client's current plan instead of offering it again", () => {
    render(
      <PlanOptions
        subscribedPlanIds={["care_pro"]}
        plans={[
          {
            id: "care_pro",
            name: "Care Pro",
            description: "Monthly dev hours and reports.",
            monthlyAmount: 9900,
            price: "$449/mo",
            checkout,
          },
        ]}
      />,
    );

    expect(screen.getByText("Current plan")).toBeInTheDocument();
    expect(
      screen.queryByRole("button", { name: "Subscribe to Care Pro" }),
    ).not.toBeInTheDocument();
  });
});
