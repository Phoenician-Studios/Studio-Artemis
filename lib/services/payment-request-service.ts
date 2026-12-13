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
import {
  createWorkItemsRepository,
  type WorkItemsRepository,
} from "@/lib/repositories/work-items-repository";
import { BillingProfileNotFoundError } from "@/lib/services/billing-service";
import {
  PaymentRequestClosedError,
  PaymentRequestNotFoundError,
  ProjectRequestWithoutAccountError,
  WorkItemAlreadyBilledError,
  WorkItemOfAnotherClientError,
} from "@/lib/services/payment-request-errors";
import { findProjectRequestOrThrow } from "@/lib/services/project-request-errors";
import { WorkItemNotFoundError } from "@/lib/services/work-item-errors";
import { billingCurrency } from "@/lib/stripe/catalog";
import type { PaymentRequest, PaymentRequestItem } from "@/lib/types/models";
import {
  canCancelPaymentRequest,
  totalOf,
} from "@/lib/validation/payment-request";
import { workItemBillingStates } from "@/lib/work-items/billing-state";

type PaymentRequestServiceDependencies = {
  paymentRequests: Pick<
    PaymentRequestsRepository,
    "create" | "update" | "listByUid"
  >;
  workItems: Pick<WorkItemsRepository, "findByIds">;
  users: Pick<UsersRepository, "findById">;
  projectRequests: Pick<ProjectRequestsRepository, "findById">;
  now: () => Date;
};

type RequestedServices = {
  items: readonly PaymentRequestItem[];
  note?: string;
};

type ClientPaymentRequest = RequestedServices & {
  uid: string;
  // The client's changes and bug reports this request bills, if any.
  workItemIds?: readonly string[];
};

type ProjectPaymentRequest = RequestedServices & { projectRequestId: string };

// Admin-side: what the studio asks a client to pay. Nothing touches Stripe
// here; Checkout starts only when the client pays, so a request never
// expires. Callers must have checked the admin claim.
export const createPaymentRequestService = ({
  paymentRequests,
  workItems,
  users,
  projectRequests,
  now,
}: PaymentRequestServiceDependencies) => {
  const store = ({
    uid,
    items,
    note,
    workItemIds,
    projectRequestId,
  }: ClientPaymentRequest & {
    projectRequestId?: string;
  }): Promise<PaymentRequest> =>
    paymentRequests.create({
      uid,
      ...(projectRequestId && { projectRequestId }),
      ...(workItemIds?.length && { workItemIds: [...workItemIds] }),
      items: [...items],
      amount: totalOf(items),
      currency: billingCurrency,
      ...(note && { note }),
      status: "open",
      createdAt: now(),
    });

  const ensureClientExists = async (uid: string) => {
    if (!(await users.findById(uid))) {
      throw new BillingProfileNotFoundError(uid);
    }
  };

  const ensureWorkItemsOfClient = async (
    uid: string,
    workItemIds: readonly string[],
  ) => {
    const found = await workItems.findByIds(workItemIds);
    workItemIds.forEach((id, index) => {
      const item = found[index];
      if (!item) throw new WorkItemNotFoundError(id);
      if (item.uid !== uid) throw new WorkItemOfAnotherClientError(id, uid);
    });
  };

  // An item is billed once; a canceled request frees it. Not transactional:
  // the studio has few admins, so two billing the same item at the same
  // moment is unlikely enough to accept.
  const ensureWorkItemsUnbilled = async (
    uid: string,
    workItemIds: readonly string[],
  ) => {
    const states = workItemBillingStates(await paymentRequests.listByUid(uid));
    for (const id of workItemIds) {
      const state = states.get(id);
      if (state) {
        throw new WorkItemAlreadyBilledError(
          id,
          state.status,
          state.paymentRequestId,
        );
      }
    }
  };

  const ensureWorkItemsBillable = async (
    uid: string,
    workItemIds: readonly string[] = [],
  ) => {
    if (workItemIds.length === 0) return;
    await Promise.all([
      ensureWorkItemsOfClient(uid, workItemIds),
      ensureWorkItemsUnbilled(uid, workItemIds),
    ]);
  };

  const createForClient = async (
    request: ClientPaymentRequest,
  ): Promise<PaymentRequest> => {
    await ensureClientExists(request.uid);
    await ensureWorkItemsBillable(request.uid, request.workItemIds);
    return store(request);
  };

  // Picks the fields it bills, so work items can't ride along unchecked:
  // only the client's own page bills those.
  const createForProjectRequest = async ({
    projectRequestId,
    items,
    note,
  }: ProjectPaymentRequest): Promise<PaymentRequest> => {
    const { uid } = await findProjectRequestOrThrow(
      projectRequests,
      projectRequestId,
    );
    if (!uid) throw new ProjectRequestWithoutAccountError(projectRequestId);
    await ensureClientExists(uid);
    return store({ uid, items, note, projectRequestId });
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
    workItems: createWorkItemsRepository(db),
    users: createUsersRepository(db),
    projectRequests: createProjectRequestsRepository(db),
    now: () => new Date(),
  });
};
