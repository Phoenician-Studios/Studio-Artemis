import type { EmbeddedCheckoutAction } from "@/components/billing/embedded-checkout-button";
import { startPaymentRequestCheckout } from "./actions";

// Binds the Pay action to one request, for the banners on portal pages.
export const payFor = (paymentRequestId: string): EmbeddedCheckoutAction =>
  startPaymentRequestCheckout.bind(null, paymentRequestId);
