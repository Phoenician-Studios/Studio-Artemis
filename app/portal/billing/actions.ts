"use server";

import { redirect } from "next/navigation";
import { requireUser } from "@/lib/auth/current-user";
import { routes } from "@/lib/routes";
import {
  AlreadySubscribedError,
  getBillingService,
  NoBillingAccountError,
} from "@/lib/services/billing-service";
import type { ActionResult } from "@/lib/types/action-result";
import { planCheckoutSchema } from "@/lib/validation/billing";

const unknownPlanMessage = "Choose one of the plans listed.";
const alreadySubscribedMessage =
  "You're already on this plan. Use Manage billing to change it.";
const noBillingAccountMessage =
  "There's nothing to manage yet. Billing details appear after your first payment.";
const billingUnavailableMessage =
  "We couldn't reach our payment provider. Please try again in a moment.";

const failure = (message: string): ActionResult => ({
  status: "error",
  message,
});

const failureFor = (error: unknown): ActionResult => {
  if (error instanceof AlreadySubscribedError) {
    return failure(alreadySubscribedMessage);
  }
  if (error instanceof NoBillingAccountError) {
    return failure(noBillingAccountMessage);
  }
  console.error("Billing action failed", error);
  return failure(billingUnavailableMessage);
};

// Success leaves the site for Stripe, so only failures are returned. The
// redirect sits outside the try because it works by throwing.
export const startPlanCheckout = async (
  plan: unknown,
): Promise<ActionResult> => {
  const user = await requireUser(routes.portalBilling);
  const parsed = planCheckoutSchema.safeParse(plan);
  if (!parsed.success) return failure(unknownPlanMessage);

  let checkoutUrl: string;
  try {
    ({ url: checkoutUrl } = await getBillingService().startPlanCheckout({
      uid: user.uid,
      plan: parsed.data,
    }));
  } catch (error) {
    return failureFor(error);
  }
  redirect(checkoutUrl);
};

export const openCustomerPortal = async (): Promise<ActionResult> => {
  const user = await requireUser(routes.portalBilling);

  let portalUrl: string;
  try {
    portalUrl = await getBillingService().createPortalSession(user.uid);
  } catch (error) {
    return failureFor(error);
  }
  redirect(portalUrl);
};
