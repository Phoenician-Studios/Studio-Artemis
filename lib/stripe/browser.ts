import { loadStripe, type Stripe } from "@stripe/stripe-js";
import { clientEnv } from "@/lib/env";

let stripeJs: Promise<Stripe | null> | undefined;

// Null when no publishable key is configured, so callers can say billing is
// unavailable instead of mounting an empty Checkout. Loaded once per page.
export const getStripeJs = (): Promise<Stripe | null> | null => {
  const publishableKey = clientEnv.NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY;
  if (!publishableKey) return null;
  stripeJs ??= loadStripe(publishableKey);
  return stripeJs;
};
