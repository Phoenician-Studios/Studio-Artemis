import { describe, expect, it } from "vitest";
import { pricedRequestHref } from "@/lib/pricing/price-links";

describe("pricedRequestHref", () => {
  it("carries the services and the price to the quote form", () => {
    expect(
      pricedRequestHref({ start: "website", pages: 4, addOns: ["logo"] }),
    ).toBe("/start-project?services=website,logo&price=website.4.logo");
  });
});
