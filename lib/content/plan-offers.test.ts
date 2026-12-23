import { describe, expect, it } from "vitest";
import { planOfferFor, planOffers } from "@/lib/content/plan-offers";

describe("planOffers", () => {
  it("lists the services on sale with its monthly price", () => {
    expect(planOffers.map(({ id, name, price }) => [id, name, price])).toEqual([
      ["website_hosting", "Website hosting", "$9/mo"],
      ["care_pro", "Care Pro", "$79/mo"],
      ["ai_assistant", "AI phone receptionist", "$99/mo"],
      ["ads_management", "Google Ads management", "$199/mo"],
    ]);
  });
});

describe("planOfferFor", () => {
  it("finds the offer for a plan id", () => {
    expect(planOfferFor("care_pro").name).toBe("Care Pro");
  });

  it("still describes a retired plan its clients pay for", () => {
    expect(planOfferFor("care_essential")).toMatchObject({
      name: "Care Essential",
      price: "$29/mo",
    });
  });
});
