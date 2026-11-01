import { describe, expect, it } from "vitest";
import { legalPageMetadata } from "@/lib/content/legal/legal-page-metadata";
import type { LegalDocument } from "@/lib/content/legal/types";

const content: LegalDocument = {
  title: "Privacy Policy",
  description: "How we handle your data.",
  path: "/privacy",
  effectiveDate: "2026-11-01",
  intro: [],
  sections: [],
};

describe("legalPageMetadata", () => {
  it("uses the document title, description and path", () => {
    expect(legalPageMetadata(content)).toEqual({
      title: "Privacy Policy",
      description: "How we handle your data.",
      alternates: { canonical: "/privacy" },
    });
  });
});
