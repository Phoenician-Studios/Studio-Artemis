"use server";

import { refresh } from "next/cache";
import { requireAdmin } from "@/lib/auth/current-user";
import { routes } from "@/lib/routes";
import {
  getAdminRequestService,
  ProjectRequestNotFoundError,
} from "@/lib/services/admin-request-service";
import { getBillingService } from "@/lib/services/billing-service";
import type { ActionResult } from "@/lib/types/action-result";
import { requestIdSchema, requestStatusSchema } from "@/lib/validation/admin";
import { paymentLinkSchema } from "@/lib/validation/billing";

export type PaymentLinkResult =
  { status: "success"; url: string } | { status: "error"; message: string };

const invalidRequestMessage = "That request or status isn't valid.";
const missingRequestMessage = "This request no longer exists.";
const statusFailedMessage = "We couldn't save the status. Please try again.";
const paymentFailedMessage =
  "We couldn't reach our payment provider. Please try again in a moment.";

const failure = (message: string) => ({ status: "error", message }) as const;

const failureFor = (error: unknown, fallbackMessage: string) => {
  if (error instanceof ProjectRequestNotFoundError) {
    return failure(missingRequestMessage);
  }
  console.error("Admin action failed", error);
  return failure(fallbackMessage);
};

export const changeRequestStatus = async (
  requestId: unknown,
  status: unknown,
): Promise<ActionResult> => {
  // Actions are callable without their page, so each checks the claim itself.
  await requireAdmin(routes.admin);
  const parsedId = requestIdSchema.safeParse(requestId);
  const parsedStatus = requestStatusSchema.safeParse(status);
  if (!parsedId.success || !parsedStatus.success) {
    return failure(invalidRequestMessage);
  }

  try {
    await getAdminRequestService().changeStatus(
      parsedId.data,
      parsedStatus.data,
    );
  } catch (error) {
    return failureFor(error, statusFailedMessage);
  }
  refresh();
  return { status: "success" };
};

export const createPaymentLink = async (
  requestId: unknown,
  form: unknown,
): Promise<ActionResult<{ url: string }>> => {
  await requireAdmin(routes.admin);
  const parsedId = requestIdSchema.safeParse(requestId);
  if (!parsedId.success) return failure(invalidRequestMessage);
  const parsedForm = paymentLinkSchema.safeParse(form);
  if (!parsedForm.success) {
    return failure(
      parsedForm.error.issues[0]?.message ?? invalidRequestMessage,
    );
  }

  let url: string;
  try {
    ({ url } = await getBillingService().createRequestPaymentLink({
      projectRequestId: parsedId.data,
      ...parsedForm.data,
    }));
  } catch (error) {
    return failureFor(error, paymentFailedMessage);
  }
  refresh();
  return { status: "success", url };
};
