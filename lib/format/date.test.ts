import { describe, expect, it } from "vitest";
import { formatDate, formatDateTime } from "@/lib/format/date";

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
