import "server-only";
import { getAdminFirestore } from "@/lib/firebase/admin";
import {
  createProjectRequestsRepository,
  type ProjectRequestsRepository,
} from "@/lib/repositories/project-requests-repository";
import {
  createSubscriptionRequestsRepository,
  type SubscriptionRequestsRepository,
} from "@/lib/repositories/subscription-requests-repository";
import {
  createUsersRepository,
  type UsersRepository,
} from "@/lib/repositories/users-repository";
import { BillingProfileNotFoundError } from "@/lib/services/billing-service";
import { ProjectRequestWithoutAccountError } from "@/lib/services/payment-request-errors";
import { findProjectRequestOrThrow } from "@/lib/services/project-request-errors";
import {
  StripePlanProjectLockedError,
  StripeRequestReadOnlyError,
} from "@/lib/services/request-edit-errors";
import {
  createRequestEditGuards,
  type RequestEditGuards,
} from "@/lib/services/request-edit-guards";
import {
  SubscriptionRequestClosedError,
  SubscriptionRequestNotFoundError,
} from "@/lib/services/subscription-request-errors";
import { billingCurrency } from "@/lib/stripe/catalog";
import { getStripeGateway } from "@/lib/stripe/stripe-gateway";
import type { OfferedPlanId, SubscriptionRequest } from "@/lib/types/models";
import type {
  PlanRequestEdit,
  PlanRequestHistory,
} from "@/lib/validation/billing";
import { movedTimestamp, timestampForDay } from "@/lib/validation/past-day";
import {
  canCancelSubscriptionRequest,
  isStripeBackedSubscriptionRequest,
} from "@/lib/validation/subscription-request";

type SubscriptionRequestServiceDependencies = {
  subscriptionRequests: Pick<
    SubscriptionRequestsRepository,
    "create" | "findById" | "update"
  >;
  users: Pick<UsersRepository, "findById">;
  projectRequests: Pick<ProjectRequestsRepository, "findById">;
  guards: RequestEditGuards;
  now: () => Date;
};

type RequestedPlan = {
  // The monthly service it starts; left out for a plan of the admin's own.
  plan?: OfferedPlanId;
  planName: string;
  // Smallest currency unit (cents), before tax.
  monthlyAmount: number;
  // Left out, the plan is dated now and waits for the client.
  history?: PlanRequestHistory;
};

type Settlement = Pick<
  SubscriptionRequest,
  "status" | "source" | "currency" | "paidAt" | "canceledAt"
>;

// Open waits for the client to start it through Checkout. A plan the studio
// records ran outside Stripe from the request's own day; an ended one also
// carries the day it stopped. Its monthly payments are recorded one by one,
// like any other money paid outside Stripe.
const settlementOf = (
  { status, currency }: Pick<PlanRequestHistory, "status" | "currency">,
  startedAt: Date,
  endedAt: Date | undefined,
): Settlement => {
  if (status === "open") {
    return {
      status,
      source: "stripe",
      currency: billingCurrency,
      // Set even when undefined, so a plan reopened drops its dates.
      paidAt: undefined,
      canceledAt: undefined,
    };
  }
  return {
    status,
    source: "manual",
    currency,
    paidAt: startedAt,
    canceledAt: status === "canceled" ? endedAt : undefined,
  };
};

// Only what changes the charge matters to a Checkout the client opened.
const changesCharge = (
  stored: SubscriptionRequest,
  { description, amount, history }: PlanRequestEdit,
) =>
  (description !== undefined && description !== stored.planName) ||
  (amount !== undefined && amount !== stored.monthlyAmount) ||
  (history !== undefined && history.status !== stored.status);

const ensureBillingEditable = (stored: SubscriptionRequest) => {
  if (isStripeBackedSubscriptionRequest(stored)) {
    throw new StripeRequestReadOnlyError(stored.id);
  }
};

const movesProject = (
  stored: SubscriptionRequest,
  { projectRequestId }: PlanRequestEdit,
) => (projectRequestId ?? undefined) !== stored.projectRequestId;

// Stripe's subscription and invoices keep the project they started on, so
// the request stays there with them.
const ensureProjectMovable = (
  stored: SubscriptionRequest,
  edit: PlanRequestEdit,
) => {
  if (movesProject(stored, edit) && isStripeBackedSubscriptionRequest(stored)) {
    throw new StripePlanProjectLockedError(stored.id);
  }
};

type ClientSubscriptionRequest = RequestedPlan & { uid: string };

type ProjectSubscriptionRequest = RequestedPlan & { projectRequestId: string };

// Admin-side: a monthly plan the studio asks a client to start. Nothing
// touches Stripe here; Checkout starts only when the client clicks Start
// subscription, so the request never expires. Callers must have checked the
// admin claim.
export const createSubscriptionRequestService = ({
  subscriptionRequests,
  users,
  projectRequests,
  guards,
  now,
}: SubscriptionRequestServiceDependencies) => {
  const store = ({
    uid,
    plan,
    planName,
    monthlyAmount,
    projectRequestId,
    history,
  }: ClientSubscriptionRequest & {
    projectRequestId?: string;
  }): Promise<SubscriptionRequest> => {
    const createdAt = history ? timestampForDay(history.date, now()) : now();
    const endedAt = history?.endedOn && timestampForDay(history.endedOn, now());
    return subscriptionRequests.create({
      uid,
      ...(projectRequestId && { projectRequestId }),
      ...(plan && { plan }),
      planName,
      monthlyAmount,
      createdAt,
      ...settlementOf(
        history ?? { status: "open", currency: billingCurrency },
        createdAt,
        endedAt,
      ),
    });
  };

  const ensureClientExists = async (uid: string) => {
    if (!(await users.findById(uid))) {
      throw new BillingProfileNotFoundError(uid);
    }
  };

  const createForClient = async (
    request: ClientSubscriptionRequest,
  ): Promise<SubscriptionRequest> => {
    await ensureClientExists(request.uid);
    return store(request);
  };

  const createForProjectRequest = async ({
    projectRequestId,
    ...plan
  }: ProjectSubscriptionRequest): Promise<SubscriptionRequest> => {
    const { uid } = await findProjectRequestOrThrow(
      projectRequests,
      projectRequestId,
    );
    if (!uid) throw new ProjectRequestWithoutAccountError(projectRequestId);
    await ensureClientExists(uid);
    return store({ uid, ...plan, projectRequestId });
  };

  const endedAtFor = ({ canceledAt }: SubscriptionRequest, endedOn: Date) =>
    canceledAt
      ? movedTimestamp(canceledAt, endedOn, now())
      : timestampForDay(endedOn, now());

  const editedRequest = (
    stored: SubscriptionRequest,
    { projectRequestId, description, amount, history }: PlanRequestEdit,
  ): SubscriptionRequest => {
    const edited = {
      ...stored,
      // Set even when undefined, so a cleared link is removed.
      projectRequestId: projectRequestId ?? undefined,
      ...(description !== undefined && { planName: description }),
      // A service is billed and listed under its own name, so a renamed one
      // becomes a plan of the admin's own.
      ...(description !== undefined &&
        description !== stored.planName && { plan: undefined }),
      ...(amount !== undefined && { monthlyAmount: amount }),
    };
    if (!history) return edited;
    const createdAt = movedTimestamp(stored.createdAt, history.date, now());
    const endedAt = history.endedOn && endedAtFor(stored, history.endedOn);
    return {
      ...edited,
      createdAt,
      ...settlementOf(history, createdAt, endedAt),
    };
  };

  // Stripe's plans keep their amount, status, dates and project; the rest is
  // the admin's while no Checkout holds the plan. A Checkout takes the
  // project into Stripe's metadata too, so a move waits until none is open.
  // Rechecked in the transaction, so a subscription the webhook records at
  // the same moment wins. The Checkout check can't join the transaction: a
  // Checkout the client opens between it and the write keeps the old price
  // and project.
  const update = async (
    id: string,
    edit: PlanRequestEdit,
  ): Promise<SubscriptionRequest> => {
    const stored = await subscriptionRequests.findById(id);
    if (!stored) throw new SubscriptionRequestNotFoundError(id);
    if (edit.projectRequestId) {
      await guards.ensureProjectOfClient(stored.uid, edit.projectRequestId);
    }
    const editsBilling =
      edit.description !== undefined ||
      edit.amount !== undefined ||
      edit.history !== undefined;
    if (editsBilling) ensureBillingEditable(stored);
    ensureProjectMovable(stored, edit);
    const reachesCheckout =
      changesCharge(stored, edit) || movesProject(stored, edit);
    if (stored.source === "stripe" && reachesCheckout) {
      await guards.ensureNoCheckoutStarted({
        kind: "subscriptionRequestId",
        id,
        uid: stored.uid,
      });
    }
    const updated = await subscriptionRequests.update(id, (current) => {
      if (editsBilling) ensureBillingEditable(current);
      ensureProjectMovable(current, edit);
      return editedRequest(current, edit);
    });
    if (!updated) throw new SubscriptionRequestNotFoundError(id);
    return updated;
  };

  // Checked inside the transaction, so it can't withdraw a request whose
  // subscription the webhook is recording at the same moment.
  const cancel = async (id: string): Promise<void> => {
    const canceled = await subscriptionRequests.update(id, (stored) => {
      if (!canCancelSubscriptionRequest(stored.status)) {
        throw new SubscriptionRequestClosedError(id, stored.status);
      }
      return { ...stored, status: "canceled", canceledAt: now() };
    });
    if (!canceled) throw new SubscriptionRequestNotFoundError(id);
  };

  return { createForClient, createForProjectRequest, update, cancel };
};

export type SubscriptionRequestService = ReturnType<
  typeof createSubscriptionRequestService
>;

export const getSubscriptionRequestService = (): SubscriptionRequestService => {
  const db = getAdminFirestore();
  const users = createUsersRepository(db);
  const projectRequests = createProjectRequestsRepository(db);
  return createSubscriptionRequestService({
    subscriptionRequests: createSubscriptionRequestsRepository(db),
    users,
    projectRequests,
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
