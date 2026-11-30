import { z } from "zod";
import { checkoutOutcomes, type CheckoutOutcome } from "@/lib/routes";

const checkoutOutcomeSchema = z.enum(checkoutOutcomes);

// The `checkout` query param only picks a notice to show; payment state
// always comes from webhooks.
export const parseCheckoutOutcome = (
  value: unknown,
): CheckoutOutcome | undefined => checkoutOutcomeSchema.safeParse(value).data;

// Checkout Session ids are "cs_" plus letters, digits and underscores; any
// other value in the URL is dropped before it reaches Stripe.
const checkoutSessionIdSchema = z.string().regex(/^cs_\w{1,250}$/);

export const parseCheckoutSessionId = (value: unknown): string | undefined =>
  checkoutSessionIdSchema.safeParse(value).data;
