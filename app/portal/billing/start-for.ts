import type { StartSubscriptionAction } from "@/components/portal/start-subscription-button";
import { startSubscriptionRequestCheckout } from "./actions";

// Binds the Start subscription action to one request, for the banners on
// portal pages. The client's auto pay choice is passed when they click.
export const startFor = (
  subscriptionRequestId: string,
): StartSubscriptionAction =>
  startSubscriptionRequestCheckout.bind(null, subscriptionRequestId);
