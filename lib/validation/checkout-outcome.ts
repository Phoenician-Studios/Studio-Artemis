import { z } from "zod";
import { checkoutOutcomes, type CheckoutOutcome } from "@/lib/routes";

const checkoutOutcomeSchema = z.enum(checkoutOutcomes);

// The `checkout` query param only picks a notice to show; payment state
// always comes from webhooks.
export const parseCheckoutOutcome = (
  value: unknown,
): CheckoutOutcome | undefined => checkoutOutcomeSchema.safeParse(value).data;
