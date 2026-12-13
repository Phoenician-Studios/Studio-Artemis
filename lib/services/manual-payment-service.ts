import "server-only";
import { recordedPaymentDescription } from "@/lib/content/manual-payments";
import { describePaymentRequest } from "@/lib/content/payment-requests";
import { getAdminFirestore } from "@/lib/firebase/admin";
import {
  createPaymentsRepository,
  type PaymentsRepository,
} from "@/lib/repositories/payments-repository";
import {
  createProjectRequestsRepository,
  type ProjectRequestsRepository,
} from "@/lib/repositories/project-requests-repository";
import {
  ManualPaymentNotFoundError,
  RequestPaymentReadOnlyError,
  StripePaymentReadOnlyError,
} from "@/lib/services/manual-payment-errors";
import { findProjectRequestOrThrow } from "@/lib/services/project-request-errors";
import type {
  ManualPaymentInput,
  Payment,
  PaymentData,
  PaymentRequest,
} from "@/lib/types/models";
import { isRecordedByStudio } from "@/lib/validation/payment";

type ManualPaymentServiceDependencies = {
  projectRequests: Pick<ProjectRequestsRepository, "findById">;
  payments: Pick<
    PaymentsRepository,
    | "create"
    | "findById"
    | "update"
    | "upsert"
    | "remove"
    | "listByPaymentRequestId"
  >;
};

type ProjectPayment = { projectRequestId: string; paymentId: string };

// The fields the admin's form sets. The note doubles as the title the client
// sees in their payments list.
const recordedFields = ({
  amount,
  currency,
  paidOn,
  note,
}: ManualPaymentInput) =>
  ({
    amount,
    currency,
    note,
    description: note ?? recordedPaymentDescription,
    createdAt: paidOn,
  }) satisfies Partial<Payment>;

// Only the project's own manual payments can change: Stripe's payment state
// comes from the webhook alone.
const ensureEditable = (
  payment: Payment | undefined,
  { projectRequestId, paymentId }: ProjectPayment,
): Payment => {
  if (payment?.projectRequestId !== projectRequestId) {
    throw new ManualPaymentNotFoundError(paymentId);
  }
  if (!isRecordedByStudio(payment)) {
    throw new StripePaymentReadOnlyError(paymentId);
  }
  if (payment.paymentRequestId) {
    throw new RequestPaymentReadOnlyError(paymentId);
  }
  return payment;
};

const isSettledByStudio = ({
  source,
  status,
}: Pick<PaymentRequest, "source" | "status">) =>
  source === "manual" && status === "paid";

// One id per request, so overlapping saves of it write the same document
// instead of each creating one and counting its money twice.
const requestPaymentIdOf = (paymentRequestId: string) =>
  `request-${paymentRequestId}`;

// The money of a request the studio recorded as paid, as the client's
// billing and the totals count it.
const requestPaymentOf = (request: PaymentRequest): PaymentData => ({
  uid: request.uid,
  projectRequestId: request.projectRequestId,
  paymentRequestId: request.id,
  checkoutSessionId: null,
  invoiceId: null,
  paymentIntentId: null,
  amount: request.paidAmount ?? request.amount,
  currency: request.currency,
  description: describePaymentRequest(request.items),
  status: "paid",
  createdAt: request.paidAt ?? request.createdAt,
  source: "manual",
});

// What a client paid the studio outside Stripe: a bank transfer, cash, an
// earlier invoice. Callers must have checked the admin claim.
export const createManualPaymentService = ({
  projectRequests,
  payments,
}: ManualPaymentServiceDependencies) => {
  // Already settled, so it is stored as paid. A guest project's payment has
  // no client to show it to, but still counts toward the project's total.
  const recordPayment = async (
    projectRequestId: string,
    input: ManualPaymentInput,
  ): Promise<Payment> => {
    const request = await findProjectRequestOrThrow(
      projectRequests,
      projectRequestId,
    );
    return payments.create({
      uid: request.uid,
      projectRequestId: request.id,
      checkoutSessionId: null,
      invoiceId: null,
      paymentIntentId: null,
      ...recordedFields(input),
      status: "paid",
      source: "manual",
    });
  };

  const updatePayment = async (
    target: ProjectPayment,
    input: ManualPaymentInput,
  ): Promise<Payment> => {
    const updated = await payments.update(target.paymentId, (stored) => ({
      ...ensureEditable(stored, target),
      ...recordedFields(input),
    }));
    if (!updated) throw new ManualPaymentNotFoundError(target.paymentId);
    return updated;
  };

  // A payment's source never changes, so checking before the delete is safe.
  const deletePayment = async (target: ProjectPayment): Promise<void> => {
    ensureEditable(await payments.findById(target.paymentId), target);
    if (!(await payments.remove(target.paymentId))) {
      throw new ManualPaymentNotFoundError(target.paymentId);
    }
  };

  // Payments recorded under another id before requests had their own. Read
  // after the request's payment is written, so a concurrent save can't slip
  // one in behind the cleanup.
  const removeLegacyRequestPayments = async (paymentRequestId: string) => {
    const ownId = requestPaymentIdOf(paymentRequestId);
    const legacy = (await payments.listByPaymentRequestId(paymentRequestId))
      .filter(isRecordedByStudio)
      .filter(({ id }) => id !== ownId);
    await Promise.all(legacy.map(({ id }) => payments.remove(id)));
  };

  // Keeps a request's manual payment in step with it: written while the
  // studio has it recorded as paid, removed once it isn't. Stripe's payments
  // for the request are never touched.
  const syncRequestPayment = async (request: PaymentRequest): Promise<void> => {
    const id = requestPaymentIdOf(request.id);
    if (isSettledByStudio(request)) {
      await payments.upsert(id, () => ({ ...requestPaymentOf(request), id }));
    } else {
      await payments.remove(id);
    }
    await removeLegacyRequestPayments(request.id);
  };

  return { recordPayment, updatePayment, deletePayment, syncRequestPayment };
};

export type ManualPaymentService = ReturnType<
  typeof createManualPaymentService
>;

export const getManualPaymentService = (): ManualPaymentService => {
  const db = getAdminFirestore();
  return createManualPaymentService({
    projectRequests: createProjectRequestsRepository(db),
    payments: createPaymentsRepository(db),
  });
};
