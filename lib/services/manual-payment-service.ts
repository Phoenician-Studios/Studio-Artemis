import "server-only";
import { recordedPaymentDescription } from "@/lib/content/manual-payments";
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
  StripePaymentReadOnlyError,
} from "@/lib/services/manual-payment-errors";
import { findProjectRequestOrThrow } from "@/lib/services/project-request-errors";
import type { ManualPaymentInput, Payment } from "@/lib/types/models";
import { isRecordedByStudio } from "@/lib/validation/payment";

type ManualPaymentServiceDependencies = {
  projectRequests: Pick<ProjectRequestsRepository, "findById">;
  payments: Pick<
    PaymentsRepository,
    "create" | "findById" | "update" | "remove"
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
  return payment;
};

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

  return { recordPayment, updatePayment, deletePayment };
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
