import { describe, expect, it } from "vitest";
import { formatMoney, formatUsd } from "@/lib/format/currency";

describe("formatUsd", () => {
  it("formats whole-dollar amounts given in cents without decimals", () => {
    expect(formatUsd(14900)).toBe("$149");
    expect(formatUsd(150000)).toBe("$1,500");
  });

  it("keeps the cents when there are any", () => {
    expect(formatUsd(475050)).toBe("$4,750.50");
  });
});

describe("formatMoney", () => {
  it("formats US dollars like formatUsd", () => {
    expect(formatMoney(44900, "usd")).toBe("$449");
    expect(formatMoney(44950, "usd")).toBe("$449.50");
  });

  it("uses the stored currency and its minor unit", () => {
    expect(formatMoney(12050, "eur")).toBe("€120.50");
    expect(formatMoney(5000, "jpy")).toBe("¥5,000");
  });
});
