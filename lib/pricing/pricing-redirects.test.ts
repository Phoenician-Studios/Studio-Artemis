import { describe, expect, it } from "vitest";
import { pricingRedirects } from "@/lib/pricing/pricing-redirects";

describe("pricingRedirects", () => {
  it("sends /pricing to Services, for now, while the prices are hidden", () => {
    expect(pricingRedirects(false)).toEqual([
      { source: "/pricing", destination: "/services", permanent: false },
    ]);
  });

  it("leaves the page alone once the prices are published", () => {
    expect(pricingRedirects(true)).toEqual([]);
  });
});
