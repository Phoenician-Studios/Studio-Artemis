import { describe, expect, it } from "vitest";
import {
  catalogPrices,
  checkoutLookupKeysFor,
  fixedTermEndFor,
  planForLookupKey,
  planForProductId,
} from "@/lib/stripe/catalog";

describe("catalog", () => {
  it("prices the services on sale as the price list does", () => {
    const amounts = Object.fromEntries(
      catalogPrices.map(({ lookupKey, unitAmount }) => [lookupKey, unitAmount]),
    );

    expect(amounts).toEqual({
      website_hosting: 900,
      care_pro: 7900,
      ai_assistant: 9900,
      ads_management: 19900,
    });
  });

  it("bills every plan monthly", () => {
    const intervals = Object.fromEntries(
      catalogPrices.map(({ lookupKey, interval }) => [lookupKey, interval]),
    );

    expect(intervals).toEqual({
      website_hosting: "month",
      care_pro: "month",
      ai_assistant: "month",
      ads_management: "month",
    });
  });

  it("checks out a plan with its monthly price only", () => {
    expect(checkoutLookupKeysFor("care_pro")).toEqual(["care_pro"]);
    expect(checkoutLookupKeysFor("ai_assistant")).toEqual(["ai_assistant"]);
  });

  it("ends the pay-monthly website 12 months after billing starts", () => {
    expect(
      fixedTermEndFor("website_monthly", new Date("2026-11-02T15:00:00Z")),
    ).toEqual(new Date("2027-11-02T15:00:00Z"));
  });

  it("keeps a month-end start on the last day of a shorter month", () => {
    expect(
      fixedTermEndFor("website_monthly", new Date("2028-02-29T00:00:00Z")),
    ).toEqual(new Date("2029-02-28T00:00:00Z"));
  });

  it("leaves open-ended plans without an end", () => {
    expect(
      fixedTermEndFor("care_essential", new Date("2026-11-02T00:00:00Z")),
    ).toBeUndefined();
  });

  it("maps a recurring lookup key back to its plan", () => {
    expect(planForLookupKey("care_essential")).toBe("care_essential");
    expect(planForLookupKey("ai_assistant")).toBe("ai_assistant");
  });

  it("maps a catalog product back to its plan", () => {
    expect(planForProductId("studio_artemis_care_pro")).toBe("care_pro");
    expect(planForProductId("prod_custom")).toBeUndefined();
  });

  it("still recognises a retired plan's price and product", () => {
    expect(planForLookupKey("website_monthly")).toBe("website_monthly");
    expect(planForProductId("studio_artemis_care_essential")).toBe(
      "care_essential",
    );
  });

  it("maps anything else to no plan", () => {
    expect(planForLookupKey("something_else")).toBeUndefined();
    expect(planForLookupKey(null)).toBeUndefined();
  });
});
