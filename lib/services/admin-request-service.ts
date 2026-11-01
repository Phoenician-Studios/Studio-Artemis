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
import type {
  Payment,
  ProjectRequest,
  ProjectRequestStatus,
} from "@/lib/types/models";

export class ProjectRequestNotFoundError extends Error {
  constructor(id: string) {
    super(`Project request ${id} does not exist.`);
    this.name = "ProjectRequestNotFoundError";
  }
}

type AdminRequestServiceDependencies = {
  projectRequests: Pick<
    ProjectRequestsRepository,
    "listAll" | "listByStatus" | "findById" | "updateStatus"
  >;
  payments: Pick<PaymentsRepository, "listByProjectRequestId">;
};

export type RequestDetail = {
  request: ProjectRequest;
  payments: Payment[];
};

// Callers must have checked the admin claim; nothing here is scoped to a user.
export const createAdminRequestService = ({
  projectRequests,
  payments,
}: AdminRequestServiceDependencies) => {
  const findRequest = async (id: string): Promise<ProjectRequest> => {
    const request = await projectRequests.findById(id);
    if (!request) {
      throw new ProjectRequestNotFoundError(id);
    }
    return request;
  };

  const listRequests = (status?: ProjectRequestStatus) =>
    status ? projectRequests.listByStatus(status) : projectRequests.listAll();

  const getRequestDetail = async (id: string): Promise<RequestDetail> => {
    const [request, requestPayments] = await Promise.all([
      findRequest(id),
      payments.listByProjectRequestId(id),
    ]);
    return { request, payments: requestPayments };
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
  });
};
