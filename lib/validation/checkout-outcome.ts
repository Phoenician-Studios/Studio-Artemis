import { z } from "zod";
import type { CheckoutOutcome } from "@/lib/routes";

const checkoutOutcomeSchema = z.enum([
  "success",
  "canceled",
] as const satisfies readonly CheckoutOutcome[]);

// The `checkout` query param only picks a notice to show; payment state
// always comes from webhooks.
export const parseCheckoutOutcome = (
  value: unknown,
): CheckoutOutcome | undefined => checkoutOutcomeSchema.safeParse(value).data;
