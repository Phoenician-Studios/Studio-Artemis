"use server";

import type {
  CancelServiceAction,
  UndoCancellationAction,
} from "@/components/portal/monthly-services";
import { requireUser } from "@/lib/auth/current-user";
import { routes } from "@/lib/routes";
import {
  CancellationChoiceError,
  getBillingService,
  PlanEndedError,
  PlanNotFoundError,
} from "@/lib/services/billing-service";
import { siteConfig } from "@/lib/site-config";
import {
  CancellationNotReversibleError,
  ServiceChangedError,
} from "@/lib/stripe/errors";
import { subscriptionIdSchema } from "@/lib/validation/admin";
import {
  cancellationChoiceSchema,
  serviceEndSchema,
} from "@/lib/validation/subscription";

const missingServiceMessage = "This service no longer exists.";
const endedServiceMessage = "This service has already ended.";
const invalidChoiceMessage = "Choose one of the options listed.";
const notReversibleMessage = `This can't be undone here. Email us at ${siteConfig.email} and we'll help.`;
const changedMessage =
  "Your services changed a moment ago. Refresh the page and choose again.";
const unavailableMessage =
  "We couldn't reach our payment provider, so nothing changed. Please try again in a moment.";

const failure = (message: string) => ({ status: "error", message }) as const;

const failureFor = (error: unknown) => {
  if (error instanceof PlanNotFoundError) return failure(missingServiceMessage);
  if (error instanceof PlanEndedError) return failure(endedServiceMessage);
  if (error instanceof CancellationChoiceError) {
    return failure(invalidChoiceMessage);
  }
  if (error instanceof CancellationNotReversibleError) {
    return failure(notReversibleMessage);
  }
  if (error instanceof ServiceChangedError) return failure(changedMessage);
  console.error("Changing a monthly service failed", error);
  return failure(unavailableMessage);
};

// Stripe confirms both changes through the webhook, which updates the stored
// plan; the page shows the change meanwhile.
export const cancelService = async (
  subscriptionId: unknown,
  choice: unknown,
  endsOn: unknown,
): ReturnType<CancelServiceAction> => {
  const user = await requireUser(routes.portalServices);
  const parsedId = subscriptionIdSchema.safeParse(subscriptionId);
  if (!parsedId.success) return failure(missingServiceMessage);
  const parsedChoice = cancellationChoiceSchema.safeParse(choice);
  if (!parsedChoice.success) return failure(invalidChoiceMessage);
  const parsedEnd = serviceEndSchema.safeParse(endsOn);
  if (!parsedEnd.success) return failure(changedMessage);

  try {
    await getBillingService().cancelPlan({
      uid: user.uid,
      subscriptionId: parsedId.data,
      choice: parsedChoice.data,
      endsOn: parsedEnd.data,
    });
    return { status: "success" };
  } catch (error) {
    return failureFor(error);
  }
};

export const undoCancellation = async (
  subscriptionId: unknown,
): ReturnType<UndoCancellationAction> => {
  const user = await requireUser(routes.portalServices);
  const parsedId = subscriptionIdSchema.safeParse(subscriptionId);
  if (!parsedId.success) return failure(missingServiceMessage);

  try {
    await getBillingService().undoCancellation({
      uid: user.uid,
      subscriptionId: parsedId.data,
    });
    return { status: "success" };
  } catch (error) {
    return failureFor(error);
  }
};
