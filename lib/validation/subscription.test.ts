import { describe, expect, it } from "vitest";
import {
  canCancelPlan,
  canUndoCancellation,
  otherHostingPlanOf,
  isSubscriptionRunning,
  paysAutomatically,
} from "@/lib/validation/subscription";
import { aSubscription } from "@/tests/support/portal-fixtures";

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

describe("canUndoCancellation", () => {
  const periodEnd = new Date("2027-01-01T00:00:00.000Z");
  const canceled = aSubscription({
    currentPeriodEnd: periodEnd,
    cancelAt: periodEnd,
    canceledByClient: true,
  });

  it("lets a client take back their own cancellation", () => {
    expect(canUndoCancellation(canceled)).toBe(true);
    expect(
      canUndoCancellation(
        aSubscription({ currentPeriodEnd: periodEnd, hostingFrom: periodEnd }),
      ),
    ).toBe(true);
  });

  it.each([
    ["the studio scheduled", { canceledByClient: undefined }],
    ["has passed", { status: "canceled" }],
    ["is a fixed term's", { plan: "website_monthly" }],
  ] as const)("keeps an end that %s", (_case, overrides) => {
    expect(canUndoCancellation({ ...canceled, ...overrides })).toBe(false);
  });
});

describe("otherHostingPlanOf", () => {
  const care = aSubscription({ id: "sub_care", plan: "care_pro" });
  const hosting = aSubscription({ id: "sub_hosting", plan: "website_hosting" });

  it("finds the plan that keeps the website online", () => {
    expect(otherHostingPlanOf(care, [care, hosting])).toBe(hosting);
  });

  it("counts Care Pro that is moving to hosting", () => {
    const moving = { ...care, hostingFrom: care.currentPeriodEnd };

    expect(otherHostingPlanOf(hosting, [moving, hosting])).toBe(moving);
  });

  it("counts a pay-monthly website until its last month", () => {
    const website = {
      ...hosting,
      plan: "website_monthly" as const,
      cancelAt: new Date(hosting.currentPeriodEnd.getTime() + 1),
    };
    const lastMonth = { ...website, cancelAt: hosting.currentPeriodEnd };

    expect(otherHostingPlanOf(care, [care, website])).toBe(website);
    expect(otherHostingPlanOf(care, [care, lastMonth])).toBeUndefined();
  });

  it.each([
    ["is ending", { cancelAt: hosting.currentPeriodEnd }],
    ["is unpaid", { status: "unpaid" }],
    ["hosts nothing", { plan: "ads_management" }],
  ] as const)("doesn't count one that %s", (_case, overrides) => {
    expect(
      otherHostingPlanOf(care, [care, { ...hosting, ...overrides }]),
    ).toBeUndefined();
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
