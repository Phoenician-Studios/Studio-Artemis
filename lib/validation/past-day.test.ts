import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  localIsoDayOf,
  pastOrTodaySchema,
  startOfUtcDay,
} from "@/lib/validation/past-day";

beforeEach(() => {
  vi.useFakeTimers({ toFake: ["Date"] });
  vi.setSystemTime(new Date("2026-12-13T09:00:00.000Z"));
});

afterEach(() => {
  vi.useRealTimers();
});

const issuesOf = (value: unknown) =>
  pastOrTodaySchema.safeParse(value).error?.issues;

describe("pastOrTodaySchema", () => {
  it("reads a day as the start of that day in UTC", () => {
    expect(pastOrTodaySchema.parse(" 2025-03-14 ")).toEqual(
      new Date("2025-03-14T00:00:00.000Z"),
    );
  });

  it("accepts today", () => {
    expect(pastOrTodaySchema.parse("2026-12-13")).toEqual(
      new Date("2026-12-13T00:00:00.000Z"),
    );
  });

  // East of UTC an admin's today is already tomorrow in UTC.
  it("accepts tomorrow in UTC once it is today somewhere", () => {
    vi.setSystemTime(new Date("2026-12-13T10:00:00.000Z"));

    expect(pastOrTodaySchema.safeParse("2026-12-14").success).toBe(true);
  });

  it("refuses a day after today", () => {
    expect(issuesOf("2026-12-14")).toEqual([
      expect.objectContaining({ message: "Pick today or an earlier day." }),
    ]);
  });

  it("refuses a day before 2000", () => {
    expect(issuesOf("1999-12-31")).toEqual([
      expect.objectContaining({ message: "Pick a day in 2000 or later." }),
    ]);
    expect(pastOrTodaySchema.safeParse("2000-01-01").success).toBe(true);
  });

  it.each(["", "14/03/2025", "2025-02-30", "2025-13-01", 20250314])(
    "rejects %j as a date",
    (value) => {
      expect(issuesOf(value)).toEqual([
        expect.objectContaining({ message: "Enter a date, like 2026-03-14." }),
      ]);
    },
  );
});

describe("startOfUtcDay", () => {
  it("drops the time of day, in UTC", () => {
    expect(startOfUtcDay(new Date("2024-03-05T23:30:00Z"))).toEqual(
      new Date("2024-03-05T00:00:00.000Z"),
    );
  });
});

describe("localIsoDayOf", () => {
  it("gives the day in the browser's own time zone", () => {
    expect(localIsoDayOf(new Date(2024, 2, 5, 23, 30))).toBe("2024-03-05");
  });
});
