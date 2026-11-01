import { describe, expect, it } from "vitest";
import { formatEffectiveDate } from "@/lib/content/legal/format-effective-date";

describe("formatEffectiveDate", () => {
  it("spells out an ISO date the way the legal pages print it", () => {
    expect(formatEffectiveDate("2026-11-01")).toBe("November 1, 2026");
  });

  it("does not shift the day for readers west of UTC", () => {
    expect(formatEffectiveDate("2026-01-01")).toBe("January 1, 2026");
  });
});
