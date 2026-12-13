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
    "create" | "findById" | "update" | "remove" | "listByPaymentRequestId"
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

  // Keeps a request's manual payment in step with it: written while the
  // studio has it recorded as paid, removed once it isn't. Stripe's payments
  // for the request are never touched.
  const syncRequestPayment = async (request: PaymentRequest): Promise<void> => {
    const linked = (await payments.listByPaymentRequestId(request.id)).filter(
      isRecordedByStudio,
    );
    const removeAll = (stale: readonly Payment[]) =>
      Promise.all(stale.map(({ id }) => payments.remove(id)));
    if (!isSettledByStudio(request)) {
      await removeAll(linked);
      return;
    }
    // A request is paid once, so any extra left by an earlier failed write
    // would count its money twice.
    const [current, ...extras] = linked;
    await removeAll(extras);
    const payment = requestPaymentOf(request);
    if (!current) {
      await payments.create(payment);
      return;
    }
    await payments.update(current.id, () => ({ ...payment, id: current.id }));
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
