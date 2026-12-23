import { describe, expect, it } from "vitest";
import {
  scheduledEndText,
  studioTaskOnEnd,
} from "@/lib/content/plan-cancellation";
import type { Subscription } from "@/lib/types/models";
import { aSubscription } from "@/tests/support/portal-fixtures";

const periodEnd = new Date("2026-12-01T00:00:00.000Z");

describe("scheduledEndText", () => {
  it("says when a plan ends, and nothing while it renews", () => {
    expect(scheduledEndText({ cancelAt: periodEnd })).toBe("Ends Dec 1, 2026");
    expect(scheduledEndText({})).toBeUndefined();
  });

  it("says what Care Pro becomes when the website stays online", () => {
    expect(
      scheduledEndText({ hostingFrom: periodEnd, hostingAmount: 900 }),
    ).toBe("Ends Dec 1, 2026, then hosting only at $9/mo");
  });
});

describe("studioTaskOnEnd", () => {
  const ending = (overrides: Partial<Subscription>) =>
    aSubscription({
      currentPeriodEnd: periodEnd,
      cancelAt: periodEnd,
      ...overrides,
    });

  it.each([
    [{ plan: "website_hosting" }, /website offline/],
    [{ plan: "care_pro" }, /website offline/],
    [
      { plan: "care_pro", cancelAt: undefined, hostingFrom: periodEnd },
      /Keep their website online/,
    ],
    [{ plan: "ai_assistant" }, /receptionist/],
    [{ plan: "ads_management", adsAfterEnd: "pause" }, /Pause/],
    [{ plan: "ads_management", adsAfterEnd: "run" }, /Leave/],
    [{ plan: "custom", monthlyAmount: 4900 }, /\$49\/mo plan covers/],
  ] as const)("tells the studio what to do for %o", (overrides, task) => {
    expect(studioTaskOnEnd(ending(overrides))).toMatch(task);
  });

  it("has nothing to do while a plan renews", () => {
    expect(studioTaskOnEnd(ending({ cancelAt: undefined }))).toBeUndefined();
  });
});
