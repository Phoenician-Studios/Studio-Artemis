import type { ProjectRequestsRepository } from "@/lib/repositories/project-requests-repository";
import type { ProjectRequest } from "@/lib/types/models";

export class ProjectRequestNotFoundError extends Error {
  constructor(id: string) {
    super(`Project request ${id} does not exist.`);
    this.name = "ProjectRequestNotFoundError";
  }
}

// Delivery only tracks work the client agreed to.
export class ProjectNotWonError extends Error {
  constructor(id: string) {
    super(`Project request ${id} is not won.`);
    this.name = "ProjectNotWonError";
  }
}

// Payments, plans or live requests point at the project.
export class ProjectHasBillingError extends Error {
  constructor(id: string) {
    super(`Project request ${id} has billing tied to it.`);
    this.name = "ProjectHasBillingError";
  }
}

// A Checkout for the project was paid but its webhook hasn't stored the
// payment or plan yet. Once it lands it will point at the project, so the
// project stays like one with billing.
export class ProjectCheckoutCompletedError extends Error {
  constructor(id: string) {
    super(`Project request ${id} has a completed Checkout not yet recorded.`);
    this.name = "ProjectCheckoutCompletedError";
  }
}

// A Checkout link for the project may still be payable, so deleting it could
// leave a payment or plan pointing at nothing.
export class OpenCheckoutsNotExpiredError extends Error {
  constructor(id: string, options?: ErrorOptions) {
    super(
      `Open Checkouts for project request ${id} could not be expired.`,
      options,
    );
    this.name = "OpenCheckoutsNotExpiredError";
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
