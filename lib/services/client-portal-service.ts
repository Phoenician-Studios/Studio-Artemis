import "server-only";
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
  createSubscriptionsRepository,
  type SubscriptionsRepository,
} from "@/lib/repositories/subscriptions-repository";
import type { Payment, ProjectRequest, Subscription } from "@/lib/types/models";
import { isSubscriptionEnded } from "@/lib/validation/subscription";

type ClientPortalServiceDependencies = {
  projectRequests: Pick<ProjectRequestsRepository, "listByUid" | "findById">;
  payments: Pick<PaymentsRepository, "listByUid">;
  subscriptions: Pick<SubscriptionsRepository, "listByUid">;
};

export type PortalOverview = {
  recentRequests: ProjectRequest[];
  recentPayments: Payment[];
  currentPlan: Subscription | undefined;
};

// The id comes from the URL; a slash would point Firestore at another path.
const isDocumentId = (id: string) => id !== "" && !id.includes("/");

const overviewRequestCount = 3;
const overviewPaymentCount = 5;

// Read-only views of one client's records. Every method takes the signed-in
// uid, so a client can never load another client's data.
export const createClientPortalService = ({
  projectRequests,
  payments,
  subscriptions,
}: ClientPortalServiceDependencies) => {
  const listRequests = (uid: string) => projectRequests.listByUid(uid);

  const findRequest = async (
    uid: string,
    id: string,
  ): Promise<ProjectRequest | undefined> => {
    if (!isDocumentId(id)) return undefined;
    const request = await projectRequests.findById(id);
    return request?.uid === uid ? request : undefined;
  };

  const listPayments = (uid: string) => payments.listByUid(uid);

  // Subscriptions come newest period first, so the first live one is current.
  const findCurrentPlan = async (
    uid: string,
  ): Promise<Subscription | undefined> =>
    (await subscriptions.listByUid(uid)).find(
      ({ status }) => !isSubscriptionEnded(status),
    );

  const getOverview = async (uid: string): Promise<PortalOverview> => {
    const [requests, clientPayments, currentPlan] = await Promise.all([
      listRequests(uid),
      listPayments(uid),
      findCurrentPlan(uid),
    ]);
    return {
      recentRequests: requests.slice(0, overviewRequestCount),
      recentPayments: clientPayments.slice(0, overviewPaymentCount),
      currentPlan,
    };
  };

  return {
    listRequests,
    findRequest,
    listPayments,
    findCurrentPlan,
    getOverview,
  };
};

export type ClientPortalService = ReturnType<typeof createClientPortalService>;

export const getClientPortalService = (): ClientPortalService => {
  const db = getAdminFirestore();
  return createClientPortalService({
    projectRequests: createProjectRequestsRepository(db),
    payments: createPaymentsRepository(db),
    subscriptions: createSubscriptionsRepository(db),
  });
};
