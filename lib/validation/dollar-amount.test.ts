import { describe, expect, it } from "vitest";
import {
  centsToDollars,
  dollarAmountPattern,
  dollarsToCents,
} from "@/lib/validation/dollar-amount";

describe("dollarsToCents", () => {
  it.each([
    ["2375", 237500],
    ["$2,375.50", 237550],
    ["0.05", 5],
  ])("reads %s as %i cents", (dollars, cents) => {
    expect(dollarAmountPattern.test(dollars)).toBe(true);
    expect(dollarsToCents(dollars)).toBe(cents);
  });

  it("rejects a decimal comma", () => {
    expect(dollarAmountPattern.test("100,50")).toBe(false);
  });
});

describe("centsToDollars", () => {
  it.each([
    [150000, "1500"],
    [125050, "1250.50"],
    [5, "0.05"],
  ])("writes %i cents as %s", (cents, dollars) => {
    expect(centsToDollars(cents)).toBe(dollars);
    expect(dollarsToCents(dollars)).toBe(cents);
  });
});
