import { describe, expect, it } from "vitest";
import { packageOffer } from "@/lib/pricing/package-offer";
import {
  defaultPriceSelection,
  type PriceSelection,
} from "@/lib/pricing/price-selection";

const select = (changes: Partial<PriceSelection> = {}): PriceSelection => ({
  ...defaultPriceSelection,
  ...changes,
});

describe("packageOffer", () => {
  it("shows the saving on the package itself", () => {
    expect(packageOffer(select())).toEqual({
      message:
        "You save $347. Bought one by one, these four parts cost $1,646.",
      isWorthSwitching: false,
    });
  });

  it("doesn't push the package on a small start", () => {
    expect(packageOffer(select({ start: "website" })).isWorthSwitching).toBe(
      false,
    );
  });

  it("says what a little more would add", () => {
    expect(
      packageOffer(select({ start: "website", addOns: ["google-business"] })),
    ).toEqual({
      message:
        "For $101 more, the Complete package adds analytics and Google Ads setup.",
      isWorthSwitching: true,
    });
  });

  it("points out when the package costs less", () => {
    expect(
      packageOffer(
        select({
          start: "website",
          addOns: ["google-business", "google-ads"],
        }),
      ).message,
    ).toBe(
      "The Complete package covers these parts for $198 less, and adds analytics.",
    );
    expect(
      packageOffer(
        select({
          start: "website",
          addOns: ["google-business", "google-ads", "analytics"],
        }),
      ).message,
    ).toBe("The Complete package covers these parts for $347 less.");
  });
});
