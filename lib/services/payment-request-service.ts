import "server-only";
import { getAdminFirestore } from "@/lib/firebase/admin";
import { requestPaymentSync } from "@/lib/payment-requests/request-payment";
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
  getManualPaymentService,
  type ManualPaymentService,
} from "@/lib/services/manual-payment-service";
import {
  PaymentRequestClosedError,
  PaymentRequestNotFoundError,
  ProjectRequestWithoutAccountError,
  WorkItemAlreadyBilledError,
  WorkItemOfAnotherClientError,
} from "@/lib/services/payment-request-errors";
import { findProjectRequestOrThrow } from "@/lib/services/project-request-errors";
import { StripeRequestReadOnlyError } from "@/lib/services/request-edit-errors";
import {
  createRequestEditGuards,
  type RequestEditGuards,
} from "@/lib/services/request-edit-guards";
import { WorkItemNotFoundError } from "@/lib/services/work-item-errors";
import { billingCurrency } from "@/lib/stripe/catalog";
import { getStripeGateway } from "@/lib/stripe/stripe-gateway";
import type { PaymentRequest, PaymentRequestItem } from "@/lib/types/models";
import type {
  PaymentRequestEdit,
  PaymentRequestHistory,
} from "@/lib/validation/billing";
import { movedTimestamp, timestampForDay } from "@/lib/validation/past-day";
import {
  canCancelPaymentRequest,
  isStripeBackedPaymentRequest,
  totalOf,
} from "@/lib/validation/payment-request";
import { workItemBillingStates } from "@/lib/work-items/billing-state";

type PaymentRequestServiceDependencies = {
  paymentRequests: Pick<
    PaymentRequestsRepository,
    "create" | "findById" | "update" | "updateWithPayments" | "listByUid"
  >;
  workItems: Pick<WorkItemsRepository, "findByIds">;
  users: Pick<UsersRepository, "findById">;
  projectRequests: Pick<ProjectRequestsRepository, "findById">;
  manualPayments: Pick<ManualPaymentService, "syncRequestPayment">;
  guards: RequestEditGuards;
  now: () => Date;
};

type RequestedServices = {
  items: readonly PaymentRequestItem[];
  note?: string;
  // Left out, the request is dated now and waits for the client.
  history?: PaymentRequestHistory;
};

type Settlement = Pick<
  PaymentRequest,
  "status" | "source" | "currency" | "paidAt" | "paidAmount"
>;

// Open waits for the client to pay through Checkout. Paid was settled
// outside Stripe, on the request's own day, for exactly its amount.
const settlementOf = (
  status: PaymentRequestHistory["status"],
  currency: string,
  { createdAt, amount }: Pick<PaymentRequest, "createdAt" | "amount">,
): Settlement =>
  status === "open"
    ? {
        status,
        source: "stripe",
        currency: billingCurrency,
        // Set even when undefined, so a request reopened drops its payment.
        paidAt: undefined,
        paidAmount: undefined,
      }
    : {
        status,
        source: "manual",
        currency,
        paidAt: createdAt,
        paidAmount: amount,
      };

const itemsChanged = (
  stored: readonly PaymentRequestItem[],
  items: readonly PaymentRequestItem[],
) => JSON.stringify(stored) !== JSON.stringify(items);

// Only what changes the charge matters to a Checkout the client opened.
const changesCharge = (
  stored: PaymentRequest,
  { items, history }: PaymentRequestEdit,
) =>
  (items !== undefined && itemsChanged(stored.items, items)) ||
  (history !== undefined && history.status !== stored.status);

const isRecordedPaid = ({
  source,
  status,
}: Pick<PaymentRequest, "source" | "status">) =>
  source === "manual" && status === "paid";

const ensureBillingEditable = (stored: PaymentRequest) => {
  if (isStripeBackedPaymentRequest(stored)) {
    throw new StripeRequestReadOnlyError(stored.id);
  }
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
  manualPayments,
  guards,
  now,
}: PaymentRequestServiceDependencies) => {
  // A request recorded as paid gets its money as a manual payment, so totals
  // and the client's billing count it. Not one transaction with the create,
  // but the sync reads the request as stored, so an edit saved in between
  // wins; if the sync fails, saving the request again repairs it.
  const store = async ({
    uid,
    items,
    note,
    workItemIds,
    projectRequestId,
    history,
  }: ClientPaymentRequest & {
    projectRequestId?: string;
  }): Promise<PaymentRequest> => {
    const amount = totalOf(items);
    const createdAt = history ? timestampForDay(history.date, now()) : now();
    const created = await paymentRequests.create({
      uid,
      ...(projectRequestId && { projectRequestId }),
      ...(workItemIds?.length && { workItemIds: [...workItemIds] }),
      items: [...items],
      amount,
      ...(note && { note }),
      createdAt,
      ...settlementOf(
        history?.status ?? "open",
        history?.currency ?? billingCurrency,
        { createdAt, amount },
      ),
    });
    if (created.source === "manual") {
      await manualPayments.syncRequestPayment(created.id);
    }
    return created;
  };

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
    history,
  }: ProjectPaymentRequest): Promise<PaymentRequest> => {
    const { uid } = await findProjectRequestOrThrow(
      projectRequests,
      projectRequestId,
    );
    if (!uid) throw new ProjectRequestWithoutAccountError(projectRequestId);
    await ensureClientExists(uid);
    return store({ uid, items, note, history, projectRequestId });
  };

  const editedRequest = (
    stored: PaymentRequest,
    { note, projectRequestId, items, history }: PaymentRequestEdit,
  ): PaymentRequest => {
    const edited = {
      ...stored,
      // Set even when undefined, so a cleared note or link is removed.
      note,
      projectRequestId: projectRequestId ?? undefined,
      ...(items && { items: [...items], amount: totalOf(items) }),
    };
    if (!history) {
      // A request recorded as paid was paid exactly its amount, so new
      // services move its money with them.
      return isRecordedPaid(stored)
        ? { ...edited, paidAmount: edited.amount }
        : edited;
    }
    const createdAt = movedTimestamp(stored.createdAt, history.date, now());
    return {
      ...edited,
      createdAt,
      ...settlementOf(history.status, history.currency, {
        createdAt,
        amount: edited.amount,
      }),
    };
  };

  // Stripe's requests keep their charge, status and dates: only the note
  // and project link change. The rest is the admin's to set while no
  // Checkout holds the request. Rechecked in the transaction, so a payment
  // the webhook records at the same moment wins. The Checkout check itself
  // can't join the transaction: a Checkout the client opens between it and
  // the write keeps the old price, and the webhook then records what Stripe
  // charged. A new project link takes the request's payments along, so the
  // money stays with the request on the admin's project pages, and the
  // studio's payment of the request is rewritten in the same transaction.
  const update = async (
    id: string,
    edit: PaymentRequestEdit,
  ): Promise<PaymentRequest> => {
    const stored = await paymentRequests.findById(id);
    if (!stored) throw new PaymentRequestNotFoundError(id);
    if (edit.projectRequestId) {
      await guards.ensureProjectOfClient(stored.uid, edit.projectRequestId);
    }
    const editsBilling = edit.items !== undefined || edit.history !== undefined;
    if (editsBilling) ensureBillingEditable(stored);
    if (stored.source === "stripe" && changesCharge(stored, edit)) {
      await guards.ensureNoCheckoutStarted({
        kind: "paymentRequestId",
        id,
        uid: stored.uid,
      });
    }
    const updated = await paymentRequests.updateWithPayments(
      id,
      (current) => {
        if (editsBilling) ensureBillingEditable(current);
        return editedRequest(current, edit);
      },
      requestPaymentSync,
    );
    if (!updated) throw new PaymentRequestNotFoundError(id);
    return updated;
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

  return { createForClient, createForProjectRequest, update, cancel };
};

export type PaymentRequestService = ReturnType<
  typeof createPaymentRequestService
>;

export const getPaymentRequestService = (): PaymentRequestService => {
  const db = getAdminFirestore();
  const users = createUsersRepository(db);
  const projectRequests = createProjectRequestsRepository(db);
  return createPaymentRequestService({
    paymentRequests: createPaymentRequestsRepository(db),
    workItems: createWorkItemsRepository(db),
    users,
    projectRequests,
    manualPayments: getManualPaymentService(),
    guards: createRequestEditGuards({
      users,
      projectRequests,
      // Built on first use, so edits that need no Checkout check run
      // without Stripe configured.
      stripe: {
        listPortalRequestCheckouts: (...args) =>
          getStripeGateway().listPortalRequestCheckouts(...args),
      },
    }),
    now: () => new Date(),
  });
};
