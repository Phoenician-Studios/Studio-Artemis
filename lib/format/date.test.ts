import { describe, expect, it } from "vitest";
import {
  formatDate,
  formatDateTime,
  formatIsoDay,
  formatLongDate,
} from "@/lib/format/date";

describe("formatLongDate", () => {
  it("spells the month out", () => {
    expect(formatLongDate(new Date("2027-01-14T23:30:00.000Z"))).toBe(
      "January 14, 2027",
    );
  });
});

describe("formatDate", () => {
  it("formats a day the same way on every server and browser", () => {
    expect(formatDate(new Date("2026-10-20T23:30:00.000Z"))).toBe(
      "Oct 20, 2026",
    );
  });
});

describe("formatDateTime", () => {
  it("adds the time in UTC, labelled as such", () => {
    expect(formatDateTime(new Date("2026-10-20T23:30:00.000Z"))).toBe(
      "Oct 20, 2026, 11:30 PM UTC",
    );
  });
});

describe("formatIsoDay", () => {
  it("gives the UTC day as a date input reads it", () => {
    expect(formatIsoDay(new Date("2026-10-20T23:30:00.000Z"))).toBe(
      "2026-10-20",
    );
  });
});
