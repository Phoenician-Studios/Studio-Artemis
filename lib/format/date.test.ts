import { describe, expect, it } from "vitest";
import { formatDate } from "@/lib/format/date";

describe("formatDate", () => {
  it("shows the calendar day in the studio's time zone", () => {
    // 03:00 UTC is still the evening before in Alabama.
    expect(formatDate(new Date("2026-10-02T03:00:00.000Z"))).toBe(
      "Oct 1, 2026",
    );
  });
});
