import type { ProjectRequestsRepository } from "@/lib/repositories/project-requests-repository";
import type { ProjectRequest } from "@/lib/types/models";

export class ProjectRequestNotFoundError extends Error {
  constructor(id: string) {
    super(`Project request ${id} does not exist.`);
    this.name = "ProjectRequestNotFoundError";
  }
}

// Payments, plans or live requests point at the project.
export class ProjectHasBillingError extends Error {
  constructor(id: string) {
    super(`Project request ${id} has billing tied to it.`);
    this.name = "ProjectHasBillingError";
  }
}

// Shared by the services that act on one request, so they fail the same way.
export const findProjectRequestOrThrow = async (
  projectRequests: Pick<ProjectRequestsRepository, "findById">,
  id: string,
): Promise<ProjectRequest> => {
  const request = await projectRequests.findById(id);
  if (!request) {
    throw new ProjectRequestNotFoundError(id);
  }
  return request;
};
