"use server";

import { refresh } from "next/cache";
import { requireAdmin } from "@/lib/auth/current-user";
import { routes } from "@/lib/routes";
import { getAdminRequestService } from "@/lib/services/admin-request-service";
import {
  BillingProfileNotFoundError,
  getBillingService,
} from "@/lib/services/billing-service";
import { ProjectRequestNotFoundError } from "@/lib/services/project-request-errors";
import type { ActionResult } from "@/lib/types/action-result";
import { requestIdSchema, requestStatusSchema } from "@/lib/validation/admin";
import {
  monthlyPlanLinkSchema,
  paymentLinkSchema,
  type CheckoutLinkForm,
  type CheckoutLinkSchema,
} from "@/lib/validation/billing";

const invalidRequestMessage = "That request or status isn't valid.";
const missingRequestMessage = "This request no longer exists.";
const statusFailedMessage = "We couldn't save the status. Please try again.";
const paymentFailedMessage = "We couldn't create the link. Please try again.";
const missingAccountMessage =
  "This client's account no longer exists, so the link can't be billed to it.";

const failure = (message: string) => ({ status: "error", message }) as const;

const failureFor = (error: unknown, fallbackMessage: string) => {
  if (error instanceof ProjectRequestNotFoundError) {
    return failure(missingRequestMessage);
  }
  if (error instanceof BillingProfileNotFoundError) {
    return failure(missingAccountMessage);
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

type CheckoutLinkRequest = {
  requestId: unknown;
  form: unknown;
  schema: CheckoutLinkSchema;
  create: (projectRequestId: string, form: CheckoutLinkForm) => Promise<string>;
};

const createCheckoutLink = async ({
  requestId,
  form,
  schema,
  create,
}: CheckoutLinkRequest): Promise<ActionResult<{ url: string }>> => {
  await requireAdmin(routes.admin);
  const parsedId = requestIdSchema.safeParse(requestId);
  if (!parsedId.success) return failure(invalidRequestMessage);
  const parsedForm = schema.safeParse(form);
  if (!parsedForm.success) {
    return failure(
      parsedForm.error.issues[0]?.message ?? invalidRequestMessage,
    );
  }

  let url: string;
  try {
    url = await create(parsedId.data, parsedForm.data);
  } catch (error) {
    return failureFor(error, paymentFailedMessage);
  }
  refresh();
  return { status: "success", url };
};

export const createPaymentLink = async (requestId: unknown, form: unknown) =>
  createCheckoutLink({
    requestId,
    form,
    schema: paymentLinkSchema,
    create: async (projectRequestId, payment) => {
      const { url } = await getBillingService().createRequestPaymentLink({
        projectRequestId,
        ...payment,
      });
      return url;
    },
  });

// Starts a subscription at a price the admin sets for this one client.
export const createMonthlyPlanLink = async (
  requestId: unknown,
  form: unknown,
) =>
  createCheckoutLink({
    requestId,
    form,
    schema: monthlyPlanLinkSchema,
    create: async (projectRequestId, { amount, description }) => {
      const { url } = await getBillingService().createRequestMonthlyPlanLink({
        projectRequestId,
        monthlyAmount: amount,
        planName: description,
      });
      return url;
    },
  });
