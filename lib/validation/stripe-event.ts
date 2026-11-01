import { z } from "zod";

// Keyed by the Stripe event id; existence alone means "already handled".
export const stripeEventSchema = z.object({
  type: z.string().min(1),
  processedAt: z.date(),
});
