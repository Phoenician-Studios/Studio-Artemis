import { describe, expect, it } from "vitest";
import { planCancellationFor } from "@/lib/content/plan-cancellation";
import { aSubscription } from "@/tests/support/portal-fixtures";

const periodEnd = new Date("2026-12-01T00:00:00.000Z");

describe("planCancellationFor", () => {
  it("names the plan and the day its services stop", () => {
    const cancellation = planCancellationFor(
      aSubscription({
        plan: "custom",
        name: "Website care",
        currentPeriodEnd: periodEnd,
      }),
    );

    expect(cancellation.planName).toBe("Website care");
    expect(cancellation.endsOn).toBe("Dec 1, 2026");
    expect(cancellation.warnings.join(" ")).toMatch(
      /On Dec 1, 2026, the services Website care covers stop/,
    );
    expect(cancellation.warnings.join(" ")).toMatch(/won't be charged again/);
  });

  it("warns that a pay-monthly website goes offline", () => {
    const cancellation = planCancellationFor(
      aSubscription({ plan: "website_monthly", currentPeriodEnd: periodEnd }),
    );

    expect(cancellation.warnings.join(" ")).toMatch(/site goes offline/);
  });

  it("adds no website warning to other plans", () => {
    const cancellation = planCancellationFor(
      aSubscription({ plan: "care_pro", currentPeriodEnd: periodEnd }),
    );

    expect(cancellation.warnings.join(" ")).not.toMatch(/offline/);
  });

  it("doesn't promise no more charges while an invoice is overdue", () => {
    const cancellation = planCancellationFor(
      aSubscription({ status: "past_due", currentPeriodEnd: periodEnd }),
    );

    expect(cancellation.warnings.join(" ")).not.toMatch(/won't be charged/);
    expect(cancellation.warnings.join(" ")).toMatch(
      /already due still needs paying/,
    );
  });
});
