import { z } from "zod";

/** The parts of a tagged link, each from the `utm_` parameter of that name. */
export const campaignParts = [
  "source",
  "medium",
  "campaign",
  "term",
  "content",
] as const;

const maxPartLength = 100;

// Cleaned up rather than refused: a badly tagged link is the studio's mistake
// and must never cost a visitor their message. One line each, because they
// are written into the studio's email.
const partSchema = z
  .string()
  .transform(
    (text) =>
      text.replace(/\s+/g, " ").trim().slice(0, maxPartLength) || undefined,
  )
  .optional();

export const campaignSchema = z.object({
  source: partSchema,
  medium: partSchema,
  campaign: partSchema,
  term: partSchema,
  content: partSchema,
});

export type Campaign = z.output<typeof campaignSchema>;
