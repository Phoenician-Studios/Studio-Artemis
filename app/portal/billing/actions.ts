"use server";

import { redirect } from "next/navigation";
import { requireUser } from "@/lib/auth/current-user";
import { routes } from "@/lib/routes";
import {
  AlreadySubscribedError,
  getBillingService,
  NoBillingAccountError,
} from "@/lib/services/billing-service";
import type { EmbeddedCheckoutAction } from "@/components/billing/embedded-checkout-button";
import type { PlanCheckoutAction } from "@/components/billing/plan-checkout-button";
import { siteConfig } from "@/lib/site-config";
import {
  SubscriptionRequestClosedError,
  SubscriptionRequestNotFoundError,
} from "@/lib/services/subscription-request-errors";
import { CheckoutAlreadyCompletedError } from "@/lib/stripe/errors";
import type { ActionResult } from "@/lib/types/action-result";
import { subscriptionRequestIdSchema } from "@/lib/validation/admin";
import { planCheckoutSchema } from "@/lib/validation/billing";
import type { ClosedSubscriptionRequestStatus } from "@/lib/validation/subscription-request";

const unknownPlanMessage = "Choose one of the plans listed.";
const alreadySubscribedMessage =
  "You're already on this plan. Use Manage billing to change it.";
const noBillingAccountMessage =
  "There's nothing to manage yet. Billing details appear after your first payment.";
const billingUnavailableMessage =
  "We couldn't reach our payment provider. Please try again in a moment.";

const missingPlanRequestMessage = "This plan request no longer exists.";
const planOnItsWayMessage =
  "Your first payment is already on its way. Your plan shows here once Stripe confirms it.";

const closedPlanRequestMessages: Record<
  ClosedSubscriptionRequestStatus,
  string
> = {
  processing: planOnItsWayMessage,
  paid: "You've already started this plan. Thank you!",
  canceled: `${siteConfig.name} withdrew this plan, so there's nothing to start.`,
};

type ActionFailure = Extract<ActionResult, { status: "error" }>;

const failure = (message: string): ActionFailure => ({
  status: "error",
  message,
});

const failureFor = (error: unknown): ActionFailure => {
  if (error instanceof AlreadySubscribedError) {
    return failure(alreadySubscribedMessage);
  }
  if (error instanceof NoBillingAccountError) {
    return failure(noBillingAccountMessage);
  }
  if (error instanceof SubscriptionRequestNotFoundError) {
    return failure(missingPlanRequestMessage);
  }
  if (error instanceof SubscriptionRequestClosedError) {
    return failure(closedPlanRequestMessages[error.status]);
  }
  if (error instanceof CheckoutAlreadyCompletedError) {
    return failure(planOnItsWayMessage);
  }
  console.error("Billing action failed", error);
  return failure(billingUnavailableMessage);
};

// The client secret lets Stripe.js mount Checkout on the billing page.
export const startPlanCheckout = async (
  plan: unknown,
): ReturnType<PlanCheckoutAction> => {
  const user = await requireUser(routes.portalBilling);
  const parsed = planCheckoutSchema.safeParse(plan);
  if (!parsed.success) return failure(unknownPlanMessage);

  try {
    const { clientSecret } = await getBillingService().startPlanCheckout({
      uid: user.uid,
      plan: parsed.data,
    });
    return { status: "success", clientSecret };
  } catch (error) {
    return failureFor(error);
  }
};

// Starts the plan the studio set up for this client. The request is
// fulfilled by the webhook once the subscription runs, never from here.
export const startSubscriptionRequestCheckout = async (
  subscriptionRequestId: unknown,
): ReturnType<EmbeddedCheckoutAction> => {
  const user = await requireUser(routes.portalBilling);
  const parsedId = subscriptionRequestIdSchema.safeParse(subscriptionRequestId);
  if (!parsedId.success) return failure(missingPlanRequestMessage);

  try {
    const { clientSecret } =
      await getBillingService().startSubscriptionRequestCheckout({
        uid: user.uid,
        subscriptionRequestId: parsedId.data,
      });
    return { status: "success", clientSecret };
  } catch (error) {
    return failureFor(error);
  }
};

// redirect() throws to navigate, so it runs outside the try.
const redirectToPortal = async (
  openSession: (uid: string) => Promise<string>,
): Promise<ActionResult> => {
  const user = await requireUser(routes.portalBilling);

  let portalUrl: string;
  try {
    portalUrl = await openSession(user.uid);
  } catch (error) {
    return failureFor(error);
  }
  redirect(portalUrl);
};

export const openCustomerPortal = async (): Promise<ActionResult> =>
  redirectToPortal((uid) => getBillingService().createPortalSession(uid));

export const openPaymentMethodUpdate = async (): Promise<ActionResult> =>
  redirectToPortal((uid) =>
    getBillingService().createPaymentMethodSession(uid),
  );
