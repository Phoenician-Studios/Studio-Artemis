import "server-only";
import { getAdminFirestore } from "@/lib/firebase/admin";
import {
  createPaymentRequestsRepository,
  type PaymentRequestsRepository,
} from "@/lib/repositories/payment-requests-repository";
import {
  createProjectRequestsRepository,
  type ProjectRequestsRepository,
} from "@/lib/repositories/project-requests-repository";
import {
  createUsersRepository,
  type UsersRepository,
} from "@/lib/repositories/users-repository";
import { BillingProfileNotFoundError } from "@/lib/services/billing-service";
import {
  PaymentRequestClosedError,
  PaymentRequestNotFoundError,
  ProjectRequestWithoutAccountError,
} from "@/lib/services/payment-request-errors";
import { findProjectRequestOrThrow } from "@/lib/services/project-request-errors";
import { billingCurrency } from "@/lib/stripe/catalog";
import { TaxCollectionOffError } from "@/lib/stripe/errors";
import type { PaymentRequest, PaymentRequestItem } from "@/lib/types/models";
import { getServerEnv } from "@/lib/env";
import { isTaxableDeliverable } from "@/lib/validation/line-item-category";
import {
  canCancelPaymentRequest,
  totalOf,
} from "@/lib/validation/payment-request";

type PaymentRequestServiceDependencies = {
  paymentRequests: Pick<PaymentRequestsRepository, "create" | "update">;
  users: Pick<UsersRepository, "findById">;
  projectRequests: Pick<ProjectRequestsRepository, "findById">;
  // Whether Checkout adds sales tax (Stripe Tax). A taxable item can't be
  // requested without it, or the client would later pay no tax on it.
  collectsTax: boolean;
  now: () => Date;
};

type RequestedServices = {
  items: readonly PaymentRequestItem[];
  note?: string;
};

type ClientPaymentRequest = RequestedServices & { uid: string };

type ProjectPaymentRequest = RequestedServices & { projectRequestId: string };

// Admin-side: what the studio asks a client to pay. Nothing touches Stripe
// here; Checkout starts only when the client pays, so a request never
// expires. Callers must have checked the admin claim.
export const createPaymentRequestService = ({
  paymentRequests,
  users,
  projectRequests,
  collectsTax,
  now,
}: PaymentRequestServiceDependencies) => {
  // Checked when the admin sends the request, not when the client pays, so
  // the client never meets a Checkout that refuses to start.
  const ensureTaxCollected = (items: readonly PaymentRequestItem[]) => {
    const hasTaxable = items.some(
      ({ category }) => category && isTaxableDeliverable(category),
    );
    if (hasTaxable && !collectsTax) throw new TaxCollectionOffError();
  };

  const store = ({
    uid,
    items,
    note,
    projectRequestId,
  }: ClientPaymentRequest & {
    projectRequestId?: string;
  }): Promise<PaymentRequest> => {
    ensureTaxCollected(items);
    return paymentRequests.create({
      uid,
      ...(projectRequestId && { projectRequestId }),
      items: [...items],
      amount: totalOf(items),
      currency: billingCurrency,
      ...(note && { note }),
      status: "open",
      createdAt: now(),
    });
  };

  const ensureClientExists = async (uid: string) => {
    if (!(await users.findById(uid))) {
      throw new BillingProfileNotFoundError(uid);
    }
  };

  const createForClient = async (
    request: ClientPaymentRequest,
  ): Promise<PaymentRequest> => {
    await ensureClientExists(request.uid);
    return store(request);
  };

  const createForProjectRequest = async ({
    projectRequestId,
    ...services
  }: ProjectPaymentRequest): Promise<PaymentRequest> => {
    const { uid } = await findProjectRequestOrThrow(
      projectRequests,
      projectRequestId,
    );
    if (!uid) throw new ProjectRequestWithoutAccountError(projectRequestId);
    await ensureClientExists(uid);
    return store({ uid, ...services, projectRequestId });
  };

  // Checked inside the transaction, so it can't cancel a request whose
  // payment the webhook is recording at the same moment.
  const cancel = async (id: string): Promise<void> => {
    const canceled = await paymentRequests.update(id, (stored) => {
      if (!canCancelPaymentRequest(stored.status)) {
        throw new PaymentRequestClosedError(id, stored.status);
      }
      return { ...stored, status: "canceled", canceledAt: now() };
    });
    if (!canceled) throw new PaymentRequestNotFoundError(id);
  };

  return { createForClient, createForProjectRequest, cancel };
};

export type PaymentRequestService = ReturnType<
  typeof createPaymentRequestService
>;

export const getPaymentRequestService = (): PaymentRequestService => {
  const db = getAdminFirestore();
  return createPaymentRequestService({
    paymentRequests: createPaymentRequestsRepository(db),
    users: createUsersRepository(db),
    projectRequests: createProjectRequestsRepository(db),
    collectsTax: getServerEnv().STRIPE_AUTOMATIC_TAX,
    now: () => new Date(),
  });
};
