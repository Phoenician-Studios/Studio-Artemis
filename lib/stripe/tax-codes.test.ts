import { describe, expect, it } from "vitest";
import {
  lineItemMetadataFor,
  lineItemProductData,
  taxCodeFor,
} from "@/lib/stripe/tax-codes";
import { lineItemCategories } from "@/lib/validation/line-item-category";

describe("taxCodeFor", () => {
  it.each([
    ["design", "txcd_10701200"],
    ["programming", "txcd_20060017"],
    ["deployment_training", "txcd_20060017"],
    ["hosting", "txcd_10701100"],
    ["saas_ai_assistant", "txcd_10105002"],
    ["maintenance", "txcd_37071011"],
    ["downloadable_template", "txcd_10202003"],
    ["software_transfer", "txcd_10203001"],
  ] as const)("maps %s to %s", (category, code) => {
    expect(taxCodeFor(category)).toBe(code);
  });

  it("never falls back to the generic electronic services code", () => {
    for (const category of lineItemCategories) {
      expect(taxCodeFor(category)).not.toBe("txcd_10000000");
    }
  });
});

describe("lineItemMetadataFor", () => {
  it("tags a line with its category and treatment", () => {
    expect(lineItemMetadataFor("software_transfer")).toEqual({
      tax_category: "software_transfer",
      tax_treatment: "taxable_deliverable",
    });
  });
});

describe("lineItemProductData", () => {
  it("names the line, codes it and notes a managed service", () => {
    expect(lineItemProductData("hosting", "Website hosting")).toEqual({
      name: "Website hosting",
      description:
        "Provided as a managed service we host and run for you. No software is transferred.",
      tax_code: "txcd_10701100",
      metadata: { tax_category: "hosting", tax_treatment: "exempt_service" },
    });
  });

  it("adds no note to labor", () => {
    expect(
      lineItemProductData("design", "Discovery & UI/UX Design"),
    ).not.toHaveProperty("description");
  });
});
