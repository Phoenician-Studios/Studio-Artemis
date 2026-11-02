export type ProseListItem = {
  /** Bolded label that opens the item, such as "Cookies:". */
  lead?: string;
  text: string;
};

/** Structured long-form copy, shared by the legal pages and the blog. */
export type ProseBlock =
  | { kind: "paragraph"; text: string }
  | { kind: "list"; items: readonly ProseListItem[] }
  /** The studio's address and email, rendered from the site config. */
  | { kind: "contact" };

export type ProseSection = {
  heading: string;
  blocks: readonly ProseBlock[];
};
