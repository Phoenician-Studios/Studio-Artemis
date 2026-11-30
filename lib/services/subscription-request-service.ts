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
  SubscriptionRequestClosedError,
  SubscriptionRequestNotFoundError,
} from "@/lib/services/subscription-request-errors";
import { billingCurrency } from "@/lib/stripe/catalog";
import type { SubscriptionRequest } from "@/lib/types/models";
import { canCancelSubscriptionRequest } from "@/lib/validation/subscription-request";

type SubscriptionRequestServiceDependencies = {
  subscriptionRequests: Pick<
    SubscriptionRequestsRepository,
    "create" | "update"
  >;
  users: Pick<UsersRepository, "findById">;
  projectRequests: Pick<ProjectRequestsRepository, "findById">;
  now: () => Date;
};

type RequestedPlan = {
  planName: string;
  // Smallest currency unit (cents), before tax.
  monthlyAmount: number;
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
  now,
}: SubscriptionRequestServiceDependencies) => {
  const store = ({
    uid,
    planName,
    monthlyAmount,
    projectRequestId,
  }: ClientSubscriptionRequest & {
    projectRequestId?: string;
  }): Promise<SubscriptionRequest> =>
    subscriptionRequests.create({
      uid,
      ...(projectRequestId && { projectRequestId }),
      planName,
      monthlyAmount,
      currency: billingCurrency,
      status: "open",
      createdAt: now(),
    });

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

  return { createForClient, createForProjectRequest, cancel };
};

export type SubscriptionRequestService = ReturnType<
  typeof createSubscriptionRequestService
>;

export const getSubscriptionRequestService = (): SubscriptionRequestService => {
  const db = getAdminFirestore();
  return createSubscriptionRequestService({
    subscriptionRequests: createSubscriptionRequestsRepository(db),
    users: createUsersRepository(db),
    projectRequests: createProjectRequestsRepository(db),
    now: () => new Date(),
  });
};
