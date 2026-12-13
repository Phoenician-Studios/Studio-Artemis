import "server-only";
import { getAdminFirestore } from "@/lib/firebase/admin";
import {
  createPaymentsRepository,
  type PaymentsRepository,
} from "@/lib/repositories/payments-repository";
import {
  createPaymentRequestsRepository,
  type PaymentRequestsRepository,
} from "@/lib/repositories/payment-requests-repository";
import {
  createProjectRequestsRepository,
  type ProjectRequestsRepository,
} from "@/lib/repositories/project-requests-repository";
import {
  createSubscriptionRequestsRepository,
  type SubscriptionRequestsRepository,
} from "@/lib/repositories/subscription-requests-repository";
import {
  createSubscriptionsRepository,
  type SubscriptionsRepository,
} from "@/lib/repositories/subscriptions-repository";
import { findProjectRequestOrThrow } from "@/lib/services/project-request-errors";
import type {
  Payment,
  PaymentRequest,
  ProjectRequest,
  ProjectRequestStatus,
  Subscription,
  SubscriptionRequest,
} from "@/lib/types/models";

type AdminRequestServiceDependencies = {
  projectRequests: Pick<
    ProjectRequestsRepository,
    "listAll" | "listByStatus" | "findById" | "updateStatus" | "listByUid"
  >;
  payments: Pick<PaymentsRepository, "listByProjectRequestId">;
  subscriptions: Pick<SubscriptionsRepository, "listByProjectRequestId">;
  paymentRequests: Pick<PaymentRequestsRepository, "listByProjectRequestId">;
  subscriptionRequests: Pick<
    SubscriptionRequestsRepository,
    "listByProjectRequestId"
  >;
};

export type RequestDetail = {
  request: ProjectRequest;
  payments: Payment[];
  // Itemised requests the client pays from their portal.
  paymentRequests: PaymentRequest[];
  // Monthly plans the client was asked to start from their portal.
  subscriptionRequests: SubscriptionRequest[];
  // Custom monthly plans set up from this request.
  plans: Subscription[];
  // The client's projects, this one included, that its requests may move
  // between. A guest's request is its only project.
  clientProjects: ProjectRequest[];
};

// Callers must have checked the admin claim; nothing here is scoped to a user.
export const createAdminRequestService = ({
  projectRequests,
  payments,
  subscriptions,
  paymentRequests,
  subscriptionRequests,
}: AdminRequestServiceDependencies) => {
  const findRequest = (id: string) =>
    findProjectRequestOrThrow(projectRequests, id);

  const listRequests = (status?: ProjectRequestStatus) =>
    status ? projectRequests.listByStatus(status) : projectRequests.listAll();

  const getRequestDetail = async (id: string): Promise<RequestDetail> => {
    const [
      request,
      requestPayments,
      requestPaymentRequests,
      requestSubscriptionRequests,
      plans,
    ] = await Promise.all([
      findRequest(id),
      payments.listByProjectRequestId(id),
      paymentRequests.listByProjectRequestId(id),
      subscriptionRequests.listByProjectRequestId(id),
      subscriptions.listByProjectRequestId(id),
    ]);
    return {
      request,
      payments: requestPayments,
      paymentRequests: requestPaymentRequests,
      subscriptionRequests: requestSubscriptionRequests,
      plans,
      clientProjects: request.uid
        ? await projectRequests.listByUid(request.uid)
        : [request],
    };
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
    paymentRequests: createPaymentRequestsRepository(db),
    subscriptionRequests: createSubscriptionRequestsRepository(db),
  });
};
