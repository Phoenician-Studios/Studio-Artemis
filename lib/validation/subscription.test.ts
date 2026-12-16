import { describe, expect, it } from "vitest";
import {
  canCancelPlan,
  isSubscriptionRunning,
  paysAutomatically,
} from "@/lib/validation/subscription";

describe("isSubscriptionRunning", () => {
  it.each(["active", "trialing"] as const)("counts %s as running", (status) => {
    expect(isSubscriptionRunning(status)).toBe(true);
  });

  it.each(["incomplete", "past_due", "unpaid", "canceled"] as const)(
    "does not count %s as running",
    (status) => {
      expect(isSubscriptionRunning(status)).toBe(false);
    },
  );
});

describe("paysAutomatically", () => {
  it("follows the stored setting", () => {
    expect(paysAutomatically({ autoPay: false })).toBe(false);
    expect(paysAutomatically({ autoPay: true })).toBe(true);
  });

  it("treats a plan stored before the setting existed as paying automatically", () => {
    expect(paysAutomatically({})).toBe(true);
  });
});

describe("canCancelPlan", () => {
  const periodEnd = new Date("2027-01-01T00:00:00.000Z");
  const plan = (
    overrides: Partial<Parameters<typeof canCancelPlan>[0]> = {},
  ) => ({
    status: "active" as const,
    currentPeriodEnd: periodEnd,
    ...overrides,
  });

  it("lets a renewing plan be canceled", () => {
    expect(canCancelPlan(plan())).toBe(true);
  });

  it("lets a plan behind on payment be canceled", () => {
    expect(canCancelPlan(plan({ status: "past_due" }))).toBe(true);
  });

  it.each(["canceled", "incomplete_expired"] as const)(
    "has nothing to cancel once %s",
    (status) => {
      expect(canCancelPlan(plan({ status }))).toBe(false);
    },
  );

  it("has nothing to cancel when the plan already ends with this period", () => {
    expect(canCancelPlan(plan({ cancelAt: periodEnd }))).toBe(false);
  });

  it("lets a fixed-term plan end sooner than its term", () => {
    const termEnd = new Date("2027-09-01T00:00:00.000Z");

    expect(canCancelPlan(plan({ cancelAt: termEnd }))).toBe(true);
  });
});
