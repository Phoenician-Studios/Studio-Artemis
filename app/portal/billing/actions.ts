"use server";

import { redirect } from "next/navigation";
import { requireUser } from "@/lib/auth/current-user";
import { routes } from "@/lib/routes";
import {
  AlreadySubscribedError,
  getBillingService,
  NoBillingAccountError,
  PlanEndedError,
  PlanNotFoundError,
} from "@/lib/services/billing-service";
import type { CancelPlanAction } from "@/components/portal/cancel-plan-button";
import type { AutoPayAction } from "@/components/portal/plan-auto-pay";
import type { StartSubscriptionAction } from "@/components/portal/start-subscription-button";
import type { PlanCheckoutAction } from "@/components/billing/plan-checkout-button";
import { siteConfig } from "@/lib/site-config";
import {
  SubscriptionRequestClosedError,
  SubscriptionRequestNotFoundError,
} from "@/lib/services/subscription-request-errors";
import { CheckoutAlreadyCompletedError } from "@/lib/stripe/errors";
import type { ActionResult } from "@/lib/types/action-result";
import {
  subscriptionIdSchema,
  subscriptionRequestIdSchema,
} from "@/lib/validation/admin";
import { autoPaySchema, planCheckoutSchema } from "@/lib/validation/billing";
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

const invalidAutoPayMessage = "Choose whether to turn auto pay on or off.";
const missingPlanMessage = "This plan no longer exists.";
const endedPlanMessage =
  "This plan has ended, so its auto pay can't be changed.";
const alreadyEndedPlanMessage = "This plan has already ended.";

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
  if (error instanceof PlanNotFoundError) {
    return failure(missingPlanMessage);
  }
  if (error instanceof PlanEndedError) {
    return failure(endedPlanMessage);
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
  autoPay: unknown,
): ReturnType<StartSubscriptionAction> => {
  const user = await requireUser(routes.portalBilling);
  const parsedId = subscriptionRequestIdSchema.safeParse(subscriptionRequestId);
  if (!parsedId.success) return failure(missingPlanRequestMessage);
  const parsedAutoPay = autoPaySchema.safeParse(autoPay);
  if (!parsedAutoPay.success) return failure(invalidAutoPayMessage);

  try {
    const { clientSecret } =
      await getBillingService().startSubscriptionRequestCheckout({
        uid: user.uid,
        subscriptionRequestId: parsedId.data,
        autoPay: parsedAutoPay.data,
      });
    return { status: "success", clientSecret };
  } catch (error) {
    return failureFor(error);
  }
};

// Stripe confirms the change through the webhook, which updates the stored
// plan; the switch shows the new setting meanwhile.
export const setPlanAutoPay = async (
  subscriptionId: unknown,
  autoPay: unknown,
): ReturnType<AutoPayAction> => {
  const user = await requireUser(routes.portalBilling);
  const parsedId = subscriptionIdSchema.safeParse(subscriptionId);
  if (!parsedId.success) return failure(missingPlanMessage);
  const parsedAutoPay = autoPaySchema.safeParse(autoPay);
  if (!parsedAutoPay.success) return failure(invalidAutoPayMessage);

  try {
    await getBillingService().setPlanAutoPay({
      uid: user.uid,
      subscriptionId: parsedId.data,
      autoPay: parsedAutoPay.data,
    });
    return { status: "success" };
  } catch (error) {
    return failureFor(error);
  }
};

// Stripe confirms the cancellation through the webhook, which stores when
// the plan ends; the button says so meanwhile.
export const cancelPlan = async (
  subscriptionId: unknown,
): ReturnType<CancelPlanAction> => {
  const user = await requireUser(routes.portalBilling);
  const parsedId = subscriptionIdSchema.safeParse(subscriptionId);
  if (!parsedId.success) return failure(missingPlanMessage);

  try {
    await getBillingService().cancelPlan({
      uid: user.uid,
      subscriptionId: parsedId.data,
    });
    return { status: "success" };
  } catch (error) {
    if (error instanceof PlanEndedError) {
      return failure(alreadyEndedPlanMessage);
    }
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
