import { describe, expect, it } from "vitest";
import {
  lineItemCategoryLabel,
  lineItemCategoryOptions,
  managedServiceNoteFor,
  sowPhaseLines,
} from "@/lib/content/line-item-categories";
import {
  lineItemCategories,
  taxTreatmentOf,
} from "@/lib/validation/line-item-category";

describe("lineItemCategoryOptions", () => {
  it("labels every category", () => {
    expect(lineItemCategoryOptions.map(({ id }) => id)).toEqual(
      lineItemCategories,
    );
  });

  it("marks taxable deliverables in their label so the admin sees it", () => {
    expect(lineItemCategoryLabel("software_transfer")).toMatch(/taxable/i);
    expect(lineItemCategoryLabel("programming")).not.toMatch(/taxable/i);
  });
});

describe("sowPhaseLines", () => {
  it("splits a build into the four separately stated service phases", () => {
    expect(sowPhaseLines.map(({ description }) => description)).toEqual([
      "Discovery & UI/UX Design",
      "Custom Engineering & Programming",
      "API Integration",
      "Deployment & Training",
    ]);
  });

  it("holds only exempt services, never a transfer", () => {
    for (const { category } of sowPhaseLines) {
      expect(taxTreatmentOf(category)).toBe("exempt_service");
    }
  });
});

describe("managedServiceNoteFor", () => {
  it("notes that hosting and AI assistants are run for the client", () => {
    expect(managedServiceNoteFor("hosting")).toMatch(/managed service/i);
    expect(managedServiceNoteFor("saas_ai_assistant")).toMatch(
      /no software is transferred/i,
    );
  });

  it("adds no note to labor or transfers", () => {
    expect(managedServiceNoteFor("programming")).toBeUndefined();
    expect(managedServiceNoteFor("software_transfer")).toBeUndefined();
  });
});
