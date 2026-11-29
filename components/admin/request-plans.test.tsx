import { render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { RequestPlans } from "@/components/admin/request-plans";
import type { Subscription } from "@/lib/types/models";

const aPlan = (overrides: Partial<Subscription> = {}): Subscription => ({
  id: "sub_1",
  uid: null,
  projectRequestId: "request-1",
  stripeSubscriptionId: "sub_1",
  plan: "custom",
  name: "Website care",
  status: "active",
  monthlyAmount: 8000,
  currentPeriodEnd: new Date("2026-12-01T12:00:00.000Z"),
  lastEventAt: new Date("2026-11-01T12:00:00.000Z"),
  ...overrides,
});

describe("RequestPlans", () => {
  it("shows each plan's price and status with a way to change the amount", () => {
    const changeAmountFor = vi.fn(() => vi.fn());
    render(
      <RequestPlans plans={[aPlan()]} changeAmountFor={changeAmountFor} />,
    );

    expect(screen.getByText("Website care")).toBeInTheDocument();
    expect(screen.getByText("$80/mo")).toBeInTheDocument();
    expect(screen.getByText("Active")).toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: "Change amount of Website care" }),
    ).toBeInTheDocument();
    expect(changeAmountFor).toHaveBeenCalledWith("sub_1");
  });

  it("offers no change on a plan that has ended", () => {
    render(
      <RequestPlans
        plans={[aPlan({ status: "canceled" })]}
        changeAmountFor={() => vi.fn()}
      />,
    );

    expect(screen.getByText("Canceled")).toBeInTheDocument();
    expect(
      screen.queryByRole("button", { name: /Change amount/ }),
    ).not.toBeInTheDocument();
  });

  it("explains when there is no plan yet", () => {
    render(<RequestPlans plans={[]} changeAmountFor={() => vi.fn()} />);

    expect(screen.getByText(/No monthly plan yet/)).toBeInTheDocument();
  });
});
