import { describe, expect, it } from "vitest";
import { pricedRequestHref } from "@/lib/pricing/price-links";

describe("pricedRequestHref", () => {
  it("carries the price to the contact form", () => {
    expect(
      pricedRequestHref({ start: "website", pages: 4, addOns: ["logo"] }),
    ).toBe("/contact?price=website.4.logo");
  });
});
