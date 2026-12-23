import { describe, expect, it } from "vitest";
import {
  decodePriceSelection,
  defaultPriceSelection,
  encodePriceSelection,
} from "@/lib/pricing/price-selection";

describe("price selection links", () => {
  it.each([
    [defaultPriceSelection, "package.3"],
    [
      { start: "website", pages: 5, addOns: ["logo", "care-pro"] },
      "website.5.logo.care-pro",
    ],
  ] as const)("survives the trip through a link", (selection, code) => {
    const copy = { ...selection, addOns: [...selection.addOns] };

    expect(encodePriceSelection(copy)).toBe(code);
    expect(decodePriceSelection(code)).toEqual(selection);
  });

  it.each([
    null,
    "",
    "package",
    "yacht.3",
    "package.2",
    "package.21",
    "package.3.5",
    "package.3.hosting",
  ])("refuses %j", (code) => {
    expect(decodePriceSelection(code)).toBeUndefined();
  });
});
