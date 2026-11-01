import { describe, expect, it } from "vitest";
import { planOffers } from "@/lib/content/plan-offers";

describe("planOffers", () => {
  it("lists every plan with its price, setup fee included", () => {
    expect(planOffers.map(({ id, name, price }) => [id, name, price])).toEqual([
      ["care_essential", "Care Essential", "$149/mo"],
      ["care_pro", "Care Pro", "$449/mo"],
      ["ai_assistant", "AI Assistant", "$249/mo + $1,500 setup"],
    ]);
  });
});
