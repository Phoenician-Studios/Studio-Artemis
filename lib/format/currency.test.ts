import { describe, expect, it } from "vitest";
import { formatUsd } from "@/lib/format/currency";

describe("formatUsd", () => {
  it("formats whole-dollar amounts given in cents without decimals", () => {
    expect(formatUsd(14900)).toBe("$149");
    expect(formatUsd(150000)).toBe("$1,500");
  });

  it("keeps the cents when there are any", () => {
    expect(formatUsd(475050)).toBe("$4,750.50");
  });
});
