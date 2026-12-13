import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { pastOrTodaySchema } from "@/lib/validation/past-day";

beforeEach(() => {
  vi.useFakeTimers({ toFake: ["Date"] });
  vi.setSystemTime(new Date("2026-12-13T09:00:00.000Z"));
});

afterEach(() => {
  vi.useRealTimers();
});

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

  it("refuses a day after today", () => {
    expect(pastOrTodaySchema.safeParse("2026-12-14").error?.issues).toEqual([
      expect.objectContaining({ message: "Pick today or an earlier day." }),
    ]);
  });

  it.each(["", "14/03/2025", "2025-02-30", "2025-13-01", 20250314])(
    "rejects %j as a date",
    (value) => {
      expect(pastOrTodaySchema.safeParse(value).error?.issues).toEqual([
        expect.objectContaining({ message: "Enter a date, like 2026-03-14." }),
      ]);
    },
  );
});
