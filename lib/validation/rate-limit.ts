import { z } from "zod";

export const rateLimitSchema = z.object({
  hits: z.array(z.date()),
  // When the newest hit leaves the window and the document can be deleted.
  expiresAt: z.date(),
});
