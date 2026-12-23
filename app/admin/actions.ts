"use server";

import { refresh } from "next/cache";
import { absoluteUrl } from "@/lib/absolute-url";
import { requireAdmin } from "@/lib/auth/current-user";
import { planOfferFor } from "@/lib/content/plan-offers";
import { stripePlanProjectLockedMessage } from "@/lib/content/request-history";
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
  WorkItemAlreadyBilledError,
  WorkItemOfAnotherClientError,
} from "@/lib/services/payment-request-errors";
import { getPaymentRequestService } from "@/lib/services/payment-request-service";
import { ProjectRequestNotFoundError } from "@/lib/services/project-request-errors";
import {
  ProjectOfAnotherClientError,
  RequestCheckoutStartedError,
  RequestCheckoutUnknownError,
  StripePlanProjectLockedError,
  StripeRequestReadOnlyError,
} from "@/lib/services/request-edit-errors";
import { WorkItemNotFoundError } from "@/lib/services/work-item-errors";
import {
  SubscriptionRequestClosedError,
  SubscriptionRequestNotFoundError,
} from "@/lib/services/subscription-request-errors";
import { getSubscriptionRequestService } from "@/lib/services/subscription-request-service";
import type { ActionResult } from "@/lib/types/action-result";
import type { ClosedPaymentRequestStatus } from "@/lib/validation/payment-request";
import type { WorkItemBillingStatus } from "@/lib/work-items/billing-state";
import { customPlanId } from "@/lib/validation/subscription";
import type { ClosedSubscriptionRequestStatus } from "@/lib/validation/subscription-request";
import {
  documentIdSchema,
  paymentRequestIdSchema,
  requestIdSchema,
  requestStatusSchema,
  subscriptionIdSchema,
  subscriptionRequestIdSchema,
} from "@/lib/validation/admin";
import type { z } from "zod";
import {
  monthlyPlanLinkSchema,
  paymentLinkSchema,
  paymentRequestEditSchema,
  paymentRequestFormSchema,
  planAmountSchema,
  planRequestEditSchema,
  planRequestFormSchema,
  type ParsedPaymentRequestForm,
  type ParsedPlanRequestForm,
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
const requestFailedMessage = "We couldn't send the request. Please try again.";
const guestRequestMessage =
  "This request has no account, so the client has no portal to pay from. Send a payment link instead.";
const missingPaymentRequestMessage = "This payment request no longer exists.";
const invalidPaymentRequestMessage = "That payment request isn't valid.";
const cancelFailedMessage = "We couldn't cancel the request. Please try again.";
const missingWorkItemMessage =
  "One of the selected changes no longer exists. Reload the page and select again.";
const foreignWorkItemMessage =
  "One of the selected changes belongs to another client.";

const billedWorkItemMessages: Record<WorkItemBillingStatus, string> = {
  billed:
    "One of the selected changes is already on a request awaiting payment. Cancel that request to bill it again.",
  paid: "The client already paid for one of the selected changes.",
};

const closedPaymentRequestMessages: Record<ClosedPaymentRequestStatus, string> =
  {
    processing:
      "The client's payment is already on its way, so it can't be canceled.",
    paid: "The client already paid this request.",
    canceled: "This request is already canceled.",
  };

const missingSubscriptionRequestMessage = "This plan request no longer exists.";
const invalidSubscriptionRequestMessage = "That plan request isn't valid.";
const withdrawFailedMessage =
  "We couldn't withdraw the plan. Please try again.";

const closedSubscriptionRequestMessages: Record<
  ClosedSubscriptionRequestStatus,
  string
> = {
  processing:
    "The client's first payment is already on its way, so the plan can't be withdrawn.",
  paid: "The client already started this plan. Cancel it in Stripe if it should stop.",
  canceled: "This plan request is already withdrawn.",
};

const editFailedMessage = "We couldn't save the request. Please try again.";
const stripeRequestMessage =
  "Stripe handles this request's amount, status and dates, so only its note and project can change.";
const checkoutStartedMessage =
  "The client has opened or finished paying this request in Stripe, so its amount and status can't change now. Cancel it and send a new one instead.";
const checkoutUnknownMessage =
  "We couldn't check Stripe for a payment in progress, so the amount stays as it is. Please try again.";
const foreignProjectMessage = "That project belongs to another client.";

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
  if (error instanceof ProjectRequestWithoutAccountError) {
    return failure(guestRequestMessage);
  }
  if (error instanceof PaymentRequestNotFoundError) {
    return failure(missingPaymentRequestMessage);
  }
  if (error instanceof PaymentRequestClosedError) {
    return failure(closedPaymentRequestMessages[error.status]);
  }
  if (error instanceof WorkItemNotFoundError) {
    return failure(missingWorkItemMessage);
  }
  if (error instanceof WorkItemOfAnotherClientError) {
    return failure(foreignWorkItemMessage);
  }
  if (error instanceof WorkItemAlreadyBilledError) {
    return failure(billedWorkItemMessages[error.status]);
  }
  if (error instanceof SubscriptionRequestNotFoundError) {
    return failure(missingSubscriptionRequestMessage);
  }
  if (error instanceof SubscriptionRequestClosedError) {
    return failure(closedSubscriptionRequestMessages[error.status]);
  }
  if (error instanceof StripeRequestReadOnlyError) {
    return failure(stripeRequestMessage);
  }
  if (error instanceof StripePlanProjectLockedError) {
    return failure(stripePlanProjectLockedMessage);
  }
  if (error instanceof RequestCheckoutStartedError) {
    return failure(checkoutStartedMessage);
  }
  if (error instanceof RequestCheckoutUnknownError) {
    return failure(checkoutUnknownMessage);
  }
  if (error instanceof ProjectOfAnotherClientError) {
    return failure(foreignProjectMessage);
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
    create: async (projectRequestId, { amount, description }) => {
      const { url } = await getBillingService().createRequestMonthlyPlanLink({
        projectRequestId,
        monthlyAmount: amount,
        planName: description,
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
    create: async (projectRequestId, { items, note, history }) => {
      const { id } = await getPaymentRequestService().createForProjectRequest({
        projectRequestId,
        items,
        note,
        history,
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

type SubscriptionRequestCreation = {
  // The client account or project request the plan bills.
  ownerId: unknown;
  form: unknown;
  create: (ownerId: string, plan: ParsedPlanRequestForm) => Promise<void>;
};

// Returns the client's billing page, where the request waits, so the admin
// may share it.
const createSubscriptionRequest = async ({
  ownerId,
  form,
  create,
}: SubscriptionRequestCreation): Promise<ActionResult<{ url: string }>> => {
  await requireAdmin(routes.admin);
  const parsedId = documentIdSchema.safeParse(ownerId);
  if (!parsedId.success) return failure(invalidRequestMessage);
  const parsedForm = planRequestFormSchema.safeParse(form);
  if (!parsedForm.success) {
    return failure(
      parsedForm.error.issues[0]?.message ?? invalidRequestMessage,
    );
  }

  try {
    await create(parsedId.data, parsedForm.data);
  } catch (error) {
    return failureFor(error, requestFailedMessage);
  }
  refresh();
  return { status: "success", url: absoluteUrl(routes.portalBilling) };
};

// A service keeps its catalog name, which is what Stripe puts on invoices.
const requestedPlanOf = ({
  plan,
  description,
}: Pick<ParsedPlanRequestForm, "plan" | "description">) =>
  plan === customPlanId
    ? { planName: description }
    : { plan, planName: planOfferFor(plan).name };

// A monthly plan the client starts from their portal. Checkout starts only
// when they click Start subscription, so the request never expires.
export const createClientSubscriptionRequest = async (
  uid: unknown,
  form: unknown,
) =>
  createSubscriptionRequest({
    ownerId: uid,
    form,
    create: async (clientUid, { amount, history, ...form }) => {
      await getSubscriptionRequestService().createForClient({
        uid: clientUid,
        monthlyAmount: amount,
        ...requestedPlanOf(form),
        history,
      });
    },
  });

// The same, from a project request whose client has an account.
export const createProjectSubscriptionRequest = async (
  requestId: unknown,
  form: unknown,
) =>
  createSubscriptionRequest({
    ownerId: requestId,
    form,
    create: async (projectRequestId, { amount, history, ...form }) => {
      await getSubscriptionRequestService().createForProjectRequest({
        projectRequestId,
        monthlyAmount: amount,
        ...requestedPlanOf(form),
        history,
      });
    },
  });

type RequestEdit<Schema extends z.ZodType> = {
  requestId: unknown;
  form: unknown;
  schema: Schema;
  invalidMessage: string;
  save: (requestId: string, edit: z.output<Schema>) => Promise<unknown>;
};

const editRequest = async <Schema extends z.ZodType>({
  requestId,
  form,
  schema,
  invalidMessage,
  save,
}: RequestEdit<Schema>): Promise<ActionResult> => {
  await requireAdmin(routes.admin);
  const parsedId = documentIdSchema.safeParse(requestId);
  if (!parsedId.success) return failure(invalidMessage);
  const parsedForm = schema.safeParse(form);
  if (!parsedForm.success) {
    return failure(parsedForm.error.issues[0]?.message ?? invalidMessage);
  }

  try {
    await save(parsedId.data, parsedForm.data);
  } catch (error) {
    return failureFor(error, editFailedMessage);
  }
  refresh();
  return { status: "success" };
};

// Back-fills or corrects a request. Stripe-backed ones take only a new note
// and project link; the service refuses the rest.
export const updatePaymentRequest = async (
  paymentRequestId: unknown,
  form: unknown,
) =>
  editRequest({
    requestId: paymentRequestId,
    form,
    schema: paymentRequestEditSchema,
    invalidMessage: invalidPaymentRequestMessage,
    save: (id, edit) => getPaymentRequestService().update(id, edit),
  });

export const updateSubscriptionRequest = async (
  subscriptionRequestId: unknown,
  form: unknown,
) =>
  editRequest({
    requestId: subscriptionRequestId,
    form,
    schema: planRequestEditSchema,
    invalidMessage: invalidSubscriptionRequestMessage,
    save: (id, edit) => getSubscriptionRequestService().update(id, edit),
  });

export const cancelSubscriptionRequest = async (
  subscriptionRequestId: unknown,
): Promise<ActionResult> => {
  await requireAdmin(routes.admin);
  const parsedId = subscriptionRequestIdSchema.safeParse(subscriptionRequestId);
  if (!parsedId.success) return failure(invalidSubscriptionRequestMessage);

  try {
    await getSubscriptionRequestService().cancel(parsedId.data);
  } catch (error) {
    return failureFor(error, withdrawFailedMessage);
  }
  refresh();
  return { status: "success" };
};
