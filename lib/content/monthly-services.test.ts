import { describe, expect, it } from "vitest";
import {
  monthlyTotalOf,
  serviceChangeNote,
  serviceScheduleText,
  withServiceChange,
} from "@/lib/content/monthly-services";
import type { CancellationChoice } from "@/lib/validation/subscription";
import { aSubscription } from "@/tests/support/portal-fixtures";

const periodEnd = new Date("2027-01-14T00:00:00.000Z");

const care = aSubscription({
  id: "sub_care",
  plan: "care_pro",
  monthlyAmount: 7900,
  currentPeriodEnd: periodEnd,
});
const hosting = aSubscription({
  id: "sub_hosting",
  plan: "website_hosting",
  monthlyAmount: 900,
  currentPeriodEnd: periodEnd,
});
const receptionist = aSubscription({
  id: "sub_ai",
  plan: "ai_assistant",
  monthlyAmount: 9900,
  currentPeriodEnd: periodEnd,
});
const ads = aSubscription({
  id: "sub_ads",
  plan: "ads_management",
  monthlyAmount: 19900,
  currentPeriodEnd: periodEnd,
});

const canceled = (
  plan: typeof care,
  choice: CancellationChoice,
  plans = [plan],
) => withServiceChange(plan, { kind: "canceled", choice }, plans);

describe("serviceScheduleText", () => {
  it("says when a running service is next paid", () => {
    expect(serviceScheduleText(care, [care])).toBe(
      "Next payment January 14, 2027",
    );
  });

  it.each([
    [
      canceled(care, "keep_hosting"),
      "Works until January 14, 2027. Your website then stays online for $9 a month.",
    ],
    [
      canceled(care, "end"),
      "Works until January 14, 2027. Your website goes offline that day.",
    ],
    [
      canceled(hosting, "end"),
      "Your website goes offline on January 14, 2027.",
    ],
    [
      canceled(ads, "pause_ads"),
      "Works until January 14, 2027. We pause your ads that day.",
    ],
    [
      canceled(ads, "leave_ads_running"),
      "Works until January 14, 2027. Your ads keep running, and Google keeps charging you.",
    ],
    [
      canceled(receptionist, "end"),
      "Answers calls until January 14, 2027. Turn off call forwarding by then.",
    ],
  ])("says how a canceled service ends (%#)", (plan, text) => {
    expect(serviceScheduleText(plan, [plan])).toBe(text);
  });

  it("doesn't warn of an outage another service prevents", () => {
    expect(serviceScheduleText(canceled(hosting, "end"), [hosting, care])).toBe(
      "Works until January 14, 2027. Your website stays online with Care Pro.",
    );
  });

  it("asks for a late payment instead of promising the next one", () => {
    expect(
      serviceScheduleText(aSubscription({ status: "past_due" }), []),
    ).toMatch(/payment is due/);
  });

  it("mentions a fixed term's last day", () => {
    const website = aSubscription({
      plan: "website_monthly",
      currentPeriodEnd: periodEnd,
      cancelAt: new Date("2027-06-14T00:00:00.000Z"),
    });

    expect(serviceScheduleText(website, [website])).toBe(
      "Next payment January 14, 2027. Ends June 14, 2027.",
    );
  });
});

describe("monthlyTotalOf", () => {
  it("adds up the services and names the next payment", () => {
    expect(monthlyTotalOf([care, receptionist, ads])).toEqual({
      amount: "$377",
      period: "a month",
      next: "Next payment January 14, 2027",
    });
  });

  it("leaves out a paused service, now and after a cancellation", () => {
    const paused = { ...receptionist, status: "paused" as const };

    expect(monthlyTotalOf([care, paused]).amount).toBe("$79");
    expect(
      monthlyTotalOf([canceled(care, "keep_hosting"), paused]),
    ).toMatchObject({ amount: "$79", next: "Then $9 a month" });
  });

  it("says what is left to pay after a cancellation", () => {
    expect(
      monthlyTotalOf([canceled(care, "keep_hosting"), receptionist, ads]),
    ).toEqual({
      amount: "$377",
      period: "a month until January 14, 2027",
      next: "Then $307 a month",
    });
  });

  it("says when nothing is left to pay", () => {
    expect(monthlyTotalOf([canceled(hosting, "end")]).next).toBe(
      "Then nothing more to pay",
    );
  });

  it("names the first change when services end on different days", () => {
    const laterReceptionist = {
      ...canceled(receptionist, "end"),
      currentPeriodEnd: new Date("2027-01-20T00:00:00.000Z"),
      cancelAt: new Date("2027-01-20T00:00:00.000Z"),
    };

    expect(
      monthlyTotalOf([laterReceptionist, canceled(hosting, "end")]),
    ).toMatchObject({
      period: "a month until January 14, 2027",
      next: "Then $99 a month",
    });
  });
});

describe("withServiceChange", () => {
  it("restores a canceled service", () => {
    expect(
      withServiceChange(canceled(ads, "pause_ads"), { kind: "restored" }, []),
    ).toEqual(ads);
  });
});

describe("serviceChangeNote", () => {
  it("says until when a cancellation can be undone", () => {
    expect(serviceChangeNote(care, { kind: "canceled", choice: "end" })).toBe(
      "Care Pro is canceled. You can undo this until January 14, 2027.",
    );
    expect(serviceChangeNote(care, { kind: "restored" })).toBe(
      "Care Pro is no longer canceled. It renews on January 14, 2027.",
    );
  });
});
