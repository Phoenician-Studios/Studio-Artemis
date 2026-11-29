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
import { findProjectRequestOrThrow } from "@/lib/services/project-request-errors";
import type {
  Payment,
  ProjectRequest,
  ProjectRequestStatus,
  Subscription,
} from "@/lib/types/models";

type AdminRequestServiceDependencies = {
  projectRequests: Pick<
    ProjectRequestsRepository,
    "listAll" | "listByStatus" | "findById" | "updateStatus"
  >;
  payments: Pick<PaymentsRepository, "listByProjectRequestId">;
  subscriptions: Pick<SubscriptionsRepository, "listByProjectRequestId">;
};

export type RequestDetail = {
  request: ProjectRequest;
  payments: Payment[];
  // Custom monthly plans set up from this request.
  plans: Subscription[];
};

// Callers must have checked the admin claim; nothing here is scoped to a user.
export const createAdminRequestService = ({
  projectRequests,
  payments,
  subscriptions,
}: AdminRequestServiceDependencies) => {
  const findRequest = (id: string) =>
    findProjectRequestOrThrow(projectRequests, id);

  const listRequests = (status?: ProjectRequestStatus) =>
    status ? projectRequests.listByStatus(status) : projectRequests.listAll();

  const getRequestDetail = async (id: string): Promise<RequestDetail> => {
    const [request, requestPayments, plans] = await Promise.all([
      findRequest(id),
      payments.listByProjectRequestId(id),
      subscriptions.listByProjectRequestId(id),
    ]);
    return { request, payments: requestPayments, plans };
  };

  const changeStatus = async (id: string, status: ProjectRequestStatus) => {
    await findRequest(id);
    await projectRequests.updateStatus(id, status);
  };

  return { listRequests, getRequestDetail, changeStatus };
};

export type AdminRequestService = ReturnType<typeof createAdminRequestService>;

export const getAdminRequestService = (): AdminRequestService => {
  const db = getAdminFirestore();
  return createAdminRequestService({
    projectRequests: createProjectRequestsRepository(db),
    payments: createPaymentsRepository(db),
    subscriptions: createSubscriptionsRepository(db),
  });
};
