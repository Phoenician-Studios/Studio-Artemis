import "server-only";
import { recordedPaymentDescription } from "@/lib/content/manual-payments";
import { getAdminFirestore } from "@/lib/firebase/admin";
import { requestPaymentSync } from "@/lib/payment-requests/request-payment";
import {
  createPaymentRequestsRepository,
  type PaymentRequestsRepository,
} from "@/lib/repositories/payment-requests-repository";
import {
  createPaymentsRepository,
  type PaymentsRepository,
} from "@/lib/repositories/payments-repository";
import {
  createProjectRequestsRepository,
  type ProjectRequestsRepository,
} from "@/lib/repositories/project-requests-repository";
import {
  createUsersRepository,
  type UsersRepository,
} from "@/lib/repositories/users-repository";
import {
  ManualPaymentNotFoundError,
  RequestPaymentReadOnlyError,
  StripePaymentReadOnlyError,
  StripeReferenceRefusedError,
} from "@/lib/services/manual-payment-errors";
import { findProjectRequestOrThrow } from "@/lib/services/project-request-errors";
import {
  getStripeGateway,
  type StripeGateway,
  type StripePaymentRecord,
} from "@/lib/stripe/stripe-gateway";
import type {
  ManualPaymentInput,
  Payment,
  PaymentData,
  ProjectRequest,
} from "@/lib/types/models";
import {
  isLinkedInput,
  isLinkedToStripe,
  isRecordedByStudio,
  type LinkedManualPayment,
  type TypedManualPayment,
} from "@/lib/validation/payment";

type ManualPaymentServiceDependencies = {
  projectRequests: Pick<ProjectRequestsRepository, "findById">;
  paymentRequests: Pick<PaymentRequestsRepository, "reconcilePayment">;
  payments: Pick<
    PaymentsRepository,
    "create" | "findById" | "relocate" | "remove"
  >;
  stripe: Pick<StripeGateway, "findPaidPayment">;
  users: Pick<UsersRepository, "findById">;
};

type ProjectPayment = { projectRequestId: string; paymentId: string };

// A Stripe payment the admin named, as Stripe holds it.
type LinkedStripePayment = { reference: string; record: StripePaymentRecord };

// The note doubles as the title the client sees in their payments list.
const describedBy = (note: string | undefined) => ({
  note,
  description: note ?? recordedPaymentDescription,
});

// The fields the admin's form sets.
const typedFields = ({ amount, currency, paidOn, note }: TypedManualPayment) =>
  ({
    checkoutSessionId: null,
    invoiceId: null,
    paymentIntentId: null,
    amount,
    currency,
    ...describedBy(note),
    createdAt: paidOn,
    stripeReference: undefined,
  }) satisfies Partial<Payment>;

// Stripe's amount, currency and day, never the form's, and the ids its
// receipt is found by. The studio's note still titles it.
const linkedFields = (
  { reference, record }: LinkedStripePayment,
  note: string | undefined,
) =>
  ({
    checkoutSessionId: null,
    invoiceId: record.invoiceId,
    paymentIntentId: record.paymentIntentId,
    amount: record.amount,
    currency: record.currency,
    ...describedBy(note),
    createdAt: record.paidAt,
    stripeReference: reference,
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

// What a client paid the studio outside Stripe: a bank transfer, cash, an
// earlier invoice. Callers must have checked the admin claim.
export const createManualPaymentService = ({
  projectRequests,
  paymentRequests,
  payments,
  stripe,
  users,
}: ManualPaymentServiceDependencies) => {
  // A guest project has the customer it was billed as; a client's account
  // has its own.
  const clientCustomerIdsOf = async ({
    uid,
    stripeCustomerId,
  }: ProjectRequest): Promise<string[]> => {
    const user = uid ? await users.findById(uid) : undefined;
    return [user?.stripeCustomerId, stripeCustomerId].filter(
      (id): id is string => Boolean(id),
    );
  };

  // A client with no Stripe customer yet has nothing to compare against.
  const isClientsPayment = async (
    request: ProjectRequest,
    customerId: string | null,
  ): Promise<boolean> => {
    const clientCustomerIds = await clientCustomerIdsOf(request);
    return (
      clientCustomerIds.length === 0 ||
      (customerId !== null && clientCustomerIds.includes(customerId))
    );
  };

  const findLinkedPayment = async (
    request: ProjectRequest,
    reference: string,
  ): Promise<LinkedStripePayment> => {
    const lookup = await stripe.findPaidPayment(reference);
    if (lookup.status !== "paid") {
      throw new StripeReferenceRefusedError(reference, lookup.status);
    }
    if (!(await isClientsPayment(request, lookup.payment.customerId))) {
      throw new StripeReferenceRefusedError(reference, "other-customer");
    }
    return { reference, record: lookup.payment };
  };

  // Under the webhook's id, so the webhook finds the studio's record and
  // leaves it, and so two payments can't both claim one Stripe payment.
  const saveLinked = async (
    fromId: string | undefined,
    linked: LinkedStripePayment,
    build: (stored: Payment | undefined) => PaymentData,
  ): Promise<Payment> => {
    const result = await payments.relocate(fromId, (stored) => ({
      id: linked.record.paymentId,
      payment: build(stored),
    }));
    if (result.status === "taken") {
      throw new StripeReferenceRefusedError(linked.reference, "taken");
    }
    return result.payment;
  };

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
    const recorded = {
      uid: request.uid,
      projectRequestId: request.id,
      status: "paid",
      source: "manual",
    } as const;
    if (!isLinkedInput(input)) {
      return payments.create({ ...recorded, ...typedFields(input) });
    }

    const linked = await findLinkedPayment(request, input.stripeReference);
    return saveLinked(undefined, linked, () => ({
      ...recorded,
      ...linkedFields(linked, input.note),
    }));
  };

  const linkPayment = async (
    target: ProjectPayment,
    input: LinkedManualPayment,
  ): Promise<Payment> => {
    const request = await findProjectRequestOrThrow(
      projectRequests,
      target.projectRequestId,
    );
    const linked = await findLinkedPayment(request, input.stripeReference);
    return saveLinked(target.paymentId, linked, (stored) => ({
      ...ensureEditable(stored, target),
      ...linkedFields(linked, input.note),
    }));
  };

  // A payment no longer linked leaves the Stripe payment's id, so that
  // Stripe payment can still be linked to another one.
  const retypePayment = async (
    target: ProjectPayment,
    input: TypedManualPayment,
  ): Promise<Payment> => {
    const result = await payments.relocate(target.paymentId, (stored) => {
      const editable = ensureEditable(stored, target);
      return {
        id: isLinkedToStripe(editable) ? undefined : editable.id,
        payment: { ...editable, ...typedFields(input) },
      };
    });
    // Only a linked payment moves, and to a freshly generated id.
    if (result.status === "taken") {
      throw new Error(`Generated payment id for ${target.paymentId} is taken.`);
    }
    return result.payment;
  };

  const updatePayment = (
    target: ProjectPayment,
    input: ManualPaymentInput,
  ): Promise<Payment> =>
    isLinkedInput(input)
      ? linkPayment(target, input)
      : retypePayment(target, input);

  // A payment's source never changes, so checking before the delete is safe.
  const deletePayment = async (target: ProjectPayment): Promise<void> => {
    ensureEditable(await payments.findById(target.paymentId), target);
    if (!(await payments.remove(target.paymentId))) {
      throw new ManualPaymentNotFoundError(target.paymentId);
    }
  };

  // Keeps a request's manual payment in step with the request as stored
  // now: written while the studio has it recorded as paid, removed once it
  // isn't, with any it recorded under older ids. Only the id is taken, so a
  // sync that runs after a newer save can't bring back what that save
  // changed. Stripe's payments for the request are never touched.
  const syncRequestPayment = (paymentRequestId: string): Promise<void> =>
    paymentRequests.reconcilePayment(paymentRequestId, requestPaymentSync);

  return { recordPayment, updatePayment, deletePayment, syncRequestPayment };
};

export type ManualPaymentService = ReturnType<
  typeof createManualPaymentService
>;

export const getManualPaymentService = (): ManualPaymentService => {
  const db = getAdminFirestore();
  return createManualPaymentService({
    projectRequests: createProjectRequestsRepository(db),
    paymentRequests: createPaymentRequestsRepository(db),
    payments: createPaymentsRepository(db),
    // Built on first use, so payments without a Stripe ID are recorded,
    // edited and deleted without Stripe configured.
    stripe: {
      findPaidPayment: (...args) => getStripeGateway().findPaidPayment(...args),
    },
    users: createUsersRepository(db),
  });
};
