"use server";

import { refresh } from "next/cache";
import type { z } from "zod";
import { requireAdmin } from "@/lib/auth/current-user";
import { adminRequestHref, routes } from "@/lib/routes";
import {
  ManualPaymentNotFoundError,
  RequestPaymentReadOnlyError,
  StripePaymentReadOnlyError,
  StripeReferenceRefusedError,
  type StripeReferenceRefusal,
} from "@/lib/services/manual-payment-errors";
import { getManualPaymentService } from "@/lib/services/manual-payment-service";
import { ProjectRequestNotFoundError } from "@/lib/services/project-request-errors";
import type { ActionResult } from "@/lib/types/action-result";
import { paymentIdSchema, requestIdSchema } from "@/lib/validation/admin";
import { manualPaymentInputSchema } from "@/lib/validation/payment";

const invalidProjectMessage = "That project isn't valid.";
const invalidPaymentMessage = "That payment isn't valid.";
const missingProjectMessage =
  "This project no longer exists. Refresh to see the list.";
const missingPaymentMessage =
  "This payment no longer exists. Refresh to see the list.";
const stripePaymentMessage =
  "Stripe payments update from Stripe only, so this one can't be changed here.";
const requestPaymentMessage =
  "This payment follows its payment request. Edit the request to change it.";
const stripeReferenceMessages: Record<StripeReferenceRefusal, string> = {
  missing:
    "Stripe has no invoice or payment with that ID in this account. Check it and try again.",
  unpaid: "That Stripe invoice or payment isn't paid yet.",
  refunded:
    "That Stripe payment was refunded, so it can't be recorded as paid.",
  "no-receipt":
    "Stripe has no receipt for that ID. Use the invoice or payment ID the client paid with.",
  "other-customer":
    "That Stripe payment belongs to another customer, not this client.",
  taken: "That Stripe payment is already recorded on another payment.",
};
const recordFailedMessage = "We couldn't record the payment. Please try again.";
const saveFailedMessage = "We couldn't save the payment. Please try again.";
const deleteFailedMessage = "We couldn't delete the payment. Please try again.";

const failure = (message: string) => ({ status: "error", message }) as const;

const failureFor = (error: unknown, fallbackMessage: string) => {
  if (error instanceof ProjectRequestNotFoundError) {
    return failure(missingProjectMessage);
  }
  if (error instanceof ManualPaymentNotFoundError) {
    return failure(missingPaymentMessage);
  }
  if (error instanceof StripePaymentReadOnlyError) {
    return failure(stripePaymentMessage);
  }
  if (error instanceof RequestPaymentReadOnlyError) {
    return failure(requestPaymentMessage);
  }
  if (error instanceof StripeReferenceRefusedError) {
    return failure(stripeReferenceMessages[error.reason]);
  }
  console.error("Manual payment action failed", error);
  return failure(fallbackMessage);
};

// Actions are callable without their page, so each checks the claim itself.
// An id that can't be a project returns a signed-out admin to the list.
const requireAdminForProject = async (projectId: unknown) => {
  const parsedId = requestIdSchema.safeParse(projectId);
  await requireAdmin(
    parsedId.success ? adminRequestHref(parsedId.data) : routes.admin,
  );
  return parsedId;
};

const firstIssueOf = (error: z.ZodError) =>
  error.issues[0]?.message ?? invalidPaymentMessage;

// What the client paid outside Stripe: a bank transfer, cash, an earlier
// invoice.
export const recordManualPayment = async (
  projectId: unknown,
  form: unknown,
): Promise<ActionResult> => {
  const parsedId = await requireAdminForProject(projectId);
  if (!parsedId.success) return failure(invalidProjectMessage);
  const parsedForm = manualPaymentInputSchema.safeParse(form);
  if (!parsedForm.success) return failure(firstIssueOf(parsedForm.error));

  try {
    await getManualPaymentService().recordPayment(
      parsedId.data,
      parsedForm.data,
    );
  } catch (error) {
    return failureFor(error, recordFailedMessage);
  }
  refresh();
  return { status: "success" };
};

export const updateManualPayment = async (
  projectId: unknown,
  paymentId: unknown,
  form: unknown,
): Promise<ActionResult> => {
  const parsedId = await requireAdminForProject(projectId);
  if (!parsedId.success) return failure(invalidProjectMessage);
  const parsedPaymentId = paymentIdSchema.safeParse(paymentId);
  if (!parsedPaymentId.success) return failure(invalidPaymentMessage);
  const parsedForm = manualPaymentInputSchema.safeParse(form);
  if (!parsedForm.success) return failure(firstIssueOf(parsedForm.error));

  try {
    await getManualPaymentService().updatePayment(
      { projectRequestId: parsedId.data, paymentId: parsedPaymentId.data },
      parsedForm.data,
    );
  } catch (error) {
    return failureFor(error, saveFailedMessage);
  }
  refresh();
  return { status: "success" };
};

export const deleteManualPayment = async (
  projectId: unknown,
  paymentId: unknown,
): Promise<ActionResult> => {
  const parsedId = await requireAdminForProject(projectId);
  if (!parsedId.success) return failure(invalidProjectMessage);
  const parsedPaymentId = paymentIdSchema.safeParse(paymentId);
  if (!parsedPaymentId.success) return failure(invalidPaymentMessage);

  try {
    await getManualPaymentService().deletePayment({
      projectRequestId: parsedId.data,
      paymentId: parsedPaymentId.data,
    });
  } catch (error) {
    return failureFor(error, deleteFailedMessage);
  }
  refresh();
  return { status: "success" };
};
