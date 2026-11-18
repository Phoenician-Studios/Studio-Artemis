import { describe, expect, it } from "vitest";
import {
  demoMinutesLeft,
  hasDemoMinutesLeft,
} from "@/lib/receptionist/demo-minutes";
import { buildDemoGrant } from "@/tests/support/demo-access-fixtures";

describe("demoMinutesLeft", () => {
  it("is the budget less what was used, never below zero", () => {
    expect(demoMinutesLeft(buildDemoGrant({ minutesUsed: 4.5 }))).toBe(25.5);
    expect(demoMinutesLeft(buildDemoGrant({ minutesUsed: 31 }))).toBe(0);
  });

  it("says whether any time is left", () => {
    expect(hasDemoMinutesLeft(buildDemoGrant({ minutesUsed: 29.9 }))).toBe(
      true,
    );
    expect(hasDemoMinutesLeft(buildDemoGrant({ minutesUsed: 30 }))).toBe(false);
  });
});
