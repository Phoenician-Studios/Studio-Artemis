import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  calendarDateOf,
  localCalendarDateOf,
  pastCalendarDateSchema,
} from "@/lib/validation/calendar-date";

const schema = pastCalendarDateSchema("Enter the date.");

const firstError = (value: unknown) =>
  schema.safeParse(value).error?.issues[0]?.message;

beforeEach(() => {
  vi.useFakeTimers();
  vi.setSystemTime(new Date("2026-12-13T10:00:00Z"));
});

afterEach(() => {
  vi.useRealTimers();
});

describe("pastCalendarDateSchema", () => {
  it("reads a picked day as midnight UTC, the zone every date displays in", () => {
    expect(schema.parse("2024-03-05")).toEqual(
      new Date("2024-03-05T00:00:00.000Z"),
    );
  });

  it("asks for a date when the field is blank", () => {
    expect(firstError("")).toBe("Enter the date.");
  });

  it("rejects a day that doesn't exist", () => {
    expect(firstError("2025-02-30")).toBe("Enter the date.");
  });

  it("accepts today", () => {
    expect(schema.safeParse("2026-12-13").success).toBe(true);
  });

  // Ahead of UTC, an admin's today is already tomorrow in UTC.
  it("accepts tomorrow in UTC, which is today east of it", () => {
    expect(schema.safeParse("2026-12-14").success).toBe(true);
  });

  it("rejects a later day", () => {
    expect(firstError("2026-12-15")).toBe("Pick today or an earlier date.");
  });

  it("rejects a day before 2000", () => {
    expect(firstError("1999-12-31")).toBe("Pick a date in 2000 or later.");
    expect(schema.safeParse("2000-01-01").success).toBe(true);
  });
});

describe("calendarDateOf", () => {
  it("gives the UTC day, as dates are shown", () => {
    expect(calendarDateOf(new Date("2024-03-05T23:30:00Z"))).toBe("2024-03-05");
  });
});

describe("localCalendarDateOf", () => {
  it("gives the day in the browser's own time zone", () => {
    const date = new Date(2024, 2, 5, 23, 30);

    expect(localCalendarDateOf(date)).toBe("2024-03-05");
  });
});
