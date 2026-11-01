import { describe, expect, it } from "vitest";
import {
  catalogPrices,
  checkoutLookupKeysFor,
  planForLookupKey,
} from "@/lib/stripe/catalog";

describe("catalog", () => {
  it("prices the plans as the pricing section and Terms describe them", () => {
    const amounts = Object.fromEntries(
      catalogPrices.map(({ lookupKey, unitAmount }) => [lookupKey, unitAmount]),
    );

    expect(amounts).toEqual({
      care_essential: 14900,
      care_pro: 44900,
      ai_assistant: 24900,
      ai_assistant_setup: 150000,
    });
  });

  it("bills the plans monthly and the setup fee once", () => {
    const intervals = Object.fromEntries(
      catalogPrices.map(({ lookupKey, interval }) => [lookupKey, interval]),
    );

    expect(intervals).toEqual({
      care_essential: "month",
      care_pro: "month",
      ai_assistant: "month",
      ai_assistant_setup: undefined,
    });
  });

  it("checks out a care plan with its monthly price only", () => {
    expect(checkoutLookupKeysFor("care_pro")).toEqual(["care_pro"]);
  });

  it("adds the one-time setup fee to the AI Assistant checkout", () => {
    expect(checkoutLookupKeysFor("ai_assistant")).toEqual([
      "ai_assistant",
      "ai_assistant_setup",
    ]);
  });

  it("maps a recurring lookup key back to its plan", () => {
    expect(planForLookupKey("care_essential")).toBe("care_essential");
    expect(planForLookupKey("ai_assistant")).toBe("ai_assistant");
  });

  it("maps anything else to no plan", () => {
    expect(planForLookupKey("ai_assistant_setup")).toBeUndefined();
    expect(planForLookupKey("something_else")).toBeUndefined();
    expect(planForLookupKey(null)).toBeUndefined();
  });
});
