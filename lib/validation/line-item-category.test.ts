import { describe, expect, it } from "vitest";
import {
  isTaxableDeliverable,
  lineItemCategories,
  lineItemCategorySchema,
  recurringLineItemCategories,
  taxTreatmentOf,
} from "@/lib/validation/line-item-category";

describe("taxTreatmentOf", () => {
  it.each([
    "design",
    "programming",
    "deployment_training",
    "hosting",
    "saas_ai_assistant",
    "maintenance",
  ] as const)("treats %s as an exempt service", (category) => {
    expect(taxTreatmentOf(category)).toBe("exempt_service");
    expect(isTaxableDeliverable(category)).toBe(false);
  });

  it.each(["downloadable_template", "software_transfer"] as const)(
    "treats %s as a taxable deliverable",
    (category) => {
      expect(taxTreatmentOf(category)).toBe("taxable_deliverable");
      expect(isTaxableDeliverable(category)).toBe(true);
    },
  );
});

describe("recurringLineItemCategories", () => {
  it("never bills a software transfer or template download every month", () => {
    expect(recurringLineItemCategories).not.toContain("software_transfer");
    expect(recurringLineItemCategories).not.toContain("downloadable_template");
  });

  it("allows only categories that exist", () => {
    for (const category of recurringLineItemCategories) {
      expect(lineItemCategories).toContain(category);
    }
  });
});

describe("lineItemCategorySchema", () => {
  it("rejects an unknown category", () => {
    expect(lineItemCategorySchema.safeParse("software").success).toBe(false);
    expect(lineItemCategorySchema.safeParse("hosting").success).toBe(true);
  });
});
