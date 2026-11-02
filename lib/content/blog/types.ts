import type { ProseBlock, ProseSection } from "@/lib/content/prose";

export type BlogPost = {
  slug: string;
  title: string;
  /** One or two sentences for the blog index, search results and share cards. */
  description: string;
  /** ISO date (YYYY-MM-DD) the post went live. */
  publishedOn: string;
  readingMinutes: number;
  intro: readonly ProseBlock[];
  sections: readonly ProseSection[];
};
