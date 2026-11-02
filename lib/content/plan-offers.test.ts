import { describe, expect, it } from "vitest";
import { planOfferFor, planOffers } from "@/lib/content/plan-offers";

describe("planOffers", () => {
  it("lists every plan with its monthly price", () => {
    expect(planOffers.map(({ id, name, price }) => [id, name, price])).toEqual([
      ["care_essential", "Care Essential", "$29/mo"],
      ["care_pro", "Care Pro", "$99/mo"],
      ["ai_assistant", "AI Assistant", "$99/mo"],
      ["website_monthly", "Pay-monthly website", "$79/mo"],
    ]);
  });
});

describe("planOfferFor", () => {
  it("finds the offer for a plan id", () => {
    expect(planOfferFor("care_pro").name).toBe("Care Pro");
  });
});
