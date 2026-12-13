import "server-only";
import {
  getBillingService,
  type CompletedCheckout,
} from "@/lib/services/billing-service";
import type {
  PaymentRequest,
  Subscription,
  SubscriptionRequest,
} from "@/lib/types/models";
import {
  parseCheckoutOutcome,
  parseCheckoutSessionId,
} from "@/lib/validation/checkout-outcome";
import { isPaymentRequestDue } from "@/lib/validation/payment-request";

// The session id too, so a page can tell a Checkout whose bank debit later
// failed (the request lists it) from one still settling.
export type ReturnedCheckout = CompletedCheckout & { sessionId: string };

export type CheckoutReturnParams = { checkout?: unknown; session_id?: unknown };

// Which request the client just paid for on returning from Checkout, so its
// button can hide until the webhook settles it. Stripe being unreachable
// only means the button stays, as it did before.
export const loadReturnedCheckout = async (
  uid: string,
  { checkout, session_id }: CheckoutReturnParams,
): Promise<ReturnedCheckout | null> => {
  if (parseCheckoutOutcome(checkout) !== "success") return null;
  const sessionId = parseCheckoutSessionId(session_id);
  if (!sessionId) return null;

  try {
    const completed = await getBillingService().findReturnedCheckout({
      uid,
      sessionId,
    });
    return completed && { ...completed, sessionId };
  } catch (error) {
    console.error("Reading the returned Checkout failed", error);
    return null;
  }
};

// A Checkout the request later recorded as failed (a bank debit that
// bounced, a first plan payment that never went through) doesn't count: the
// request is open again and the client can retry.
export const isPaymentAwaitingWebhook = (
  request: PaymentRequest,
  returned: ReturnedCheckout | null,
) =>
  isPaymentRequestDue(request.status) &&
  returned?.paymentRequestId === request.id &&
  !request.failedCheckoutSessionIds?.includes(returned.sessionId);

export const isPlanAwaitingWebhook = (
  request: SubscriptionRequest,
  returned: ReturnedCheckout | null,
) => {
  if (returned?.subscriptionRequestId !== request.id) return false;
  const { subscriptionId } = returned;
  return !(
    subscriptionId && request.failedSubscriptionIds?.includes(subscriptionId)
  );
};

// The webhook stores the plan and then settles its request, but the page
// reads plans and requests in parallel: a refresh can see the request
// settled before it sees the plan. Refreshing continues until the plan the
// client just started is listed.
export const isReturnedPlanMissing = (
  returned: ReturnedCheckout | null,
  activePlans: readonly Subscription[],
) => {
  const subscriptionId = returned?.subscriptionId;
  if (!returned?.subscriptionRequestId || !subscriptionId) return false;
  return !activePlans.some(
    ({ stripeSubscriptionId }) => stripeSubscriptionId === subscriptionId,
  );
};
