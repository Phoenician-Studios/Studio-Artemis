"use server";

import { refresh } from "next/cache";
import { absoluteUrl } from "@/lib/absolute-url";
import { requireAdmin } from "@/lib/auth/current-user";
import { portalPaymentHref, routes } from "@/lib/routes";
import { getAdminRequestService } from "@/lib/services/admin-request-service";
import {
  BillingProfileNotFoundError,
  CustomPlanEndedError,
  CustomPlanNotFoundError,
  getBillingService,
} from "@/lib/services/billing-service";
import {
  PaymentRequestClosedError,
  PaymentRequestNotFoundError,
  ProjectRequestWithoutAccountError,
} from "@/lib/services/payment-request-errors";
import { getPaymentRequestService } from "@/lib/services/payment-request-service";
import { ProjectRequestNotFoundError } from "@/lib/services/project-request-errors";
import { TaxCollectionOffError } from "@/lib/stripe/errors";
import type { ActionResult } from "@/lib/types/action-result";
import type { ClosedPaymentRequestStatus } from "@/lib/validation/payment-request";
import {
  documentIdSchema,
  paymentRequestIdSchema,
  requestIdSchema,
  requestStatusSchema,
  subscriptionIdSchema,
} from "@/lib/validation/admin";
import type { z } from "zod";
import {
  monthlyPlanLinkSchema,
  paymentLinkSchema,
  paymentRequestFormSchema,
  planAmountSchema,
  type ParsedPaymentRequestForm,
} from "@/lib/validation/billing";

const invalidRequestMessage = "That request or status isn't valid.";
const missingRequestMessage = "This request no longer exists.";
const statusFailedMessage = "We couldn't save the status. Please try again.";
const paymentFailedMessage = "We couldn't create the link. Please try again.";
const missingAccountMessage =
  "This client's account no longer exists, so the link can't be billed to it.";
const invalidPlanMessage = "That plan isn't valid.";
const missingPlanMessage = "This monthly plan no longer exists.";
const endedPlanMessage =
  "This plan has ended, so its amount can't change. Set up a new plan instead.";
const amountFailedMessage = "We couldn't change the amount. Please try again.";
const taxCollectionOffMessage =
  "This includes a taxable transfer or template download, and Stripe Tax is off. Turn on Stripe Tax first, or bill only the services.";
const requestFailedMessage = "We couldn't send the request. Please try again.";
const guestRequestMessage =
  "This request has no account, so the client has no portal to pay from. Send a payment link instead.";
const missingPaymentRequestMessage = "This payment request no longer exists.";
const invalidPaymentRequestMessage = "That payment request isn't valid.";
const cancelFailedMessage = "We couldn't cancel the request. Please try again.";

const closedPaymentRequestMessages: Record<ClosedPaymentRequestStatus, string> =
  {
    processing:
      "The client's payment is already on its way, so it can't be canceled.",
    paid: "The client already paid this request.",
    canceled: "This request is already canceled.",
  };

const failure = (message: string) => ({ status: "error", message }) as const;

const failureFor = (error: unknown, fallbackMessage: string) => {
  if (error instanceof ProjectRequestNotFoundError) {
    return failure(missingRequestMessage);
  }
  if (error instanceof BillingProfileNotFoundError) {
    return failure(missingAccountMessage);
  }
  if (error instanceof CustomPlanNotFoundError) {
    return failure(missingPlanMessage);
  }
  if (error instanceof CustomPlanEndedError) {
    return failure(endedPlanMessage);
  }
  if (error instanceof TaxCollectionOffError) {
    return failure(taxCollectionOffMessage);
  }
  if (error instanceof ProjectRequestWithoutAccountError) {
    return failure(guestRequestMessage);
  }
  if (error instanceof PaymentRequestNotFoundError) {
    return failure(missingPaymentRequestMessage);
  }
  if (error instanceof PaymentRequestClosedError) {
    return failure(closedPaymentRequestMessages[error.status]);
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

type CheckoutLinkRequest<Schema extends z.ZodType> = {
  // The project request or client account the link bills.
  ownerId: unknown;
  form: unknown;
  schema: Schema;
  create: (ownerId: string, form: z.output<Schema>) => Promise<string>;
};

const createCheckoutLink = async <Schema extends z.ZodType>({
  ownerId,
  form,
  schema,
  create,
}: CheckoutLinkRequest<Schema>): Promise<ActionResult<{ url: string }>> => {
  await requireAdmin(routes.admin);
  // Request ids and uids are both document ids.
  const parsedId = documentIdSchema.safeParse(ownerId);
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
    ownerId: requestId,
    form,
    schema: paymentLinkSchema,
    create: async (projectRequestId, { lineItems }) => {
      const { url } = await getBillingService().createRequestPaymentLink({
        projectRequestId,
        lineItems,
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
    ownerId: requestId,
    form,
    schema: monthlyPlanLinkSchema,
    create: async (projectRequestId, { amount, description, category }) => {
      const { url } = await getBillingService().createRequestMonthlyPlanLink({
        projectRequestId,
        monthlyAmount: amount,
        planName: description,
        category,
      });
      return url;
    },
  });

// The new amount applies from the plan's next renewal. The page shows it once
// Stripe's webhook confirms the change.
export const changeMonthlyPlanAmount = async (
  subscriptionId: unknown,
  form: unknown,
): Promise<ActionResult> => {
  await requireAdmin(routes.admin);
  const parsedId = subscriptionIdSchema.safeParse(subscriptionId);
  if (!parsedId.success) return failure(invalidPlanMessage);
  const parsedForm = planAmountSchema.safeParse(form);
  if (!parsedForm.success) {
    return failure(parsedForm.error.issues[0]?.message ?? invalidPlanMessage);
  }

  try {
    await getBillingService().changeCustomPlanAmount({
      subscriptionId: parsedId.data,
      monthlyAmount: parsedForm.data.amount,
    });
  } catch (error) {
    return failureFor(error, amountFailedMessage);
  }
  refresh();
  return { status: "success" };
};

// Starts a plan from a client's account page, without a project request.
export const createClientMonthlyPlanLink = async (
  uid: unknown,
  form: unknown,
): Promise<ActionResult<{ url: string }>> =>
  createCheckoutLink({
    ownerId: uid,
    form,
    schema: monthlyPlanLinkSchema,
    create: async (clientUid, { amount, description, category }) => {
      const { url } = await getBillingService().createClientMonthlyPlanLink({
        uid: clientUid,
        monthlyAmount: amount,
        planName: description,
        category,
      });
      return url;
    },
  });

type PaymentRequestCreation = {
  // The client account or project request the request bills.
  ownerId: unknown;
  form: unknown;
  create: (ownerId: string, form: ParsedPaymentRequestForm) => Promise<string>;
};

// Returns the request's portal page, which the admin may share.
const createPaymentRequest = async ({
  ownerId,
  form,
  create,
}: PaymentRequestCreation): Promise<ActionResult<{ url: string }>> => {
  await requireAdmin(routes.admin);
  const parsedId = documentIdSchema.safeParse(ownerId);
  if (!parsedId.success) return failure(invalidRequestMessage);
  const parsedForm = paymentRequestFormSchema.safeParse(form);
  if (!parsedForm.success) {
    return failure(
      parsedForm.error.issues[0]?.message ?? invalidRequestMessage,
    );
  }

  let paymentRequestId: string;
  try {
    paymentRequestId = await create(parsedId.data, parsedForm.data);
  } catch (error) {
    return failureFor(error, requestFailedMessage);
  }
  refresh();
  return {
    status: "success",
    url: absoluteUrl(portalPaymentHref(paymentRequestId)),
  };
};

// An itemised request the client pays from their portal. Checkout starts
// only when they click Pay, so the request never expires.
export const createClientPaymentRequest = async (uid: unknown, form: unknown) =>
  createPaymentRequest({
    ownerId: uid,
    form,
    create: async (clientUid, services) => {
      const { id } = await getPaymentRequestService().createForClient({
        uid: clientUid,
        ...services,
      });
      return id;
    },
  });

// The same, from a project request whose client has an account.
export const createProjectPaymentRequest = async (
  requestId: unknown,
  form: unknown,
) =>
  createPaymentRequest({
    ownerId: requestId,
    form,
    create: async (projectRequestId, services) => {
      const { id } = await getPaymentRequestService().createForProjectRequest({
        projectRequestId,
        ...services,
      });
      return id;
    },
  });

export const cancelPaymentRequest = async (
  paymentRequestId: unknown,
): Promise<ActionResult> => {
  await requireAdmin(routes.admin);
  const parsedId = paymentRequestIdSchema.safeParse(paymentRequestId);
  if (!parsedId.success) return failure(invalidPaymentRequestMessage);

  try {
    await getPaymentRequestService().cancel(parsedId.data);
  } catch (error) {
    return failureFor(error, cancelFailedMessage);
  }
  refresh();
  return { status: "success" };
};
