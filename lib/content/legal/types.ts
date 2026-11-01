import type { routes } from "@/lib/routes";

export type LegalListItem = {
  /** Bolded label that opens the item, such as "Cookies:". */
  lead?: string;
  text: string;
};

export type LegalContentBlock =
  | { kind: "paragraph"; text: string }
  | { kind: "list"; items: readonly LegalListItem[] }
  /** The studio's address and email, rendered from the site config. */
  | { kind: "contact" };

export type LegalSection = {
  heading: string;
  blocks: readonly LegalContentBlock[];
};

export type LegalRoute = (typeof routes)["privacy" | "terms"];

export type LegalDocument = {
  title: string;
  description: string;
  path: LegalRoute;
  /** ISO date (YYYY-MM-DD) the document took effect. */
  effectiveDate: string;
  intro: readonly LegalContentBlock[];
  sections: readonly LegalSection[];
};
