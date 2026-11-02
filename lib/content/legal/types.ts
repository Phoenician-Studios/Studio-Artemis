import type { ProseBlock, ProseSection } from "@/lib/content/prose";
import type { routes } from "@/lib/routes";

export type LegalRoute = (typeof routes)["privacy" | "terms"];

export type LegalDocument = {
  title: string;
  description: string;
  path: LegalRoute;
  /** ISO date (YYYY-MM-DD) the document took effect. */
  effectiveDate: string;
  intro: readonly ProseBlock[];
  sections: readonly ProseSection[];
};
