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
import { isDocumentId } from "@/lib/validation/document-id";
import { isSubscriptionEnded } from "@/lib/validation/subscription";

type ClientPortalServiceDependencies = {
  projectRequests: Pick<ProjectRequestsRepository, "listByUid" | "findById">;
  payments: Pick<PaymentsRepository, "listByUid">;
  subscriptions: Pick<SubscriptionsRepository, "listByUid">;
};

export type PortalOverview = {
  recentRequests: ProjectRequest[];
  recentPayments: Payment[];
  activePlans: Subscription[];
};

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

  // A client may hold several plans at once (care and an AI assistant).
  const listActivePlans = async (uid: string): Promise<Subscription[]> =>
    (await subscriptions.listByUid(uid)).filter(
      ({ status }) => !isSubscriptionEnded(status),
    );

  const getOverview = async (uid: string): Promise<PortalOverview> => {
    const [requests, clientPayments, activePlans] = await Promise.all([
      listRequests(uid),
      listPayments(uid),
      listActivePlans(uid),
    ]);
    return {
      recentRequests: requests.slice(0, overviewRequestCount),
      recentPayments: clientPayments.slice(0, overviewPaymentCount),
      activePlans,
    };
  };

  return {
    listRequests,
    findRequest,
    listPayments,
    listActivePlans,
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
