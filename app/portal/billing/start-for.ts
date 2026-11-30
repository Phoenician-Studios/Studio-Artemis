import type { EmbeddedCheckoutAction } from "@/components/billing/embedded-checkout-button";
import { startSubscriptionRequestCheckout } from "./actions";

// Binds the Start subscription action to one request, for the banners on
// portal pages.
export const startFor = (
  subscriptionRequestId: string,
): EmbeddedCheckoutAction =>
  startSubscriptionRequestCheckout.bind(null, subscriptionRequestId);
