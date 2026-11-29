"use server";

import { redirect } from "next/navigation";
import { requireUser } from "@/lib/auth/current-user";
import { routes } from "@/lib/routes";
import {
  AlreadySubscribedError,
  getBillingService,
  NoBillingAccountError,
} from "@/lib/services/billing-service";
import type { PlanCheckoutAction } from "@/components/billing/plan-checkout-button";
import type { ActionResult } from "@/lib/types/action-result";
import { planCheckoutSchema } from "@/lib/validation/billing";

const unknownPlanMessage = "Choose one of the plans listed.";
const alreadySubscribedMessage =
  "You're already on this plan. Use Manage billing to change it.";
const noBillingAccountMessage =
  "There's nothing to manage yet. Billing details appear after your first payment.";
const billingUnavailableMessage =
  "We couldn't reach our payment provider. Please try again in a moment.";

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
