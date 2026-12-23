import "server-only";
import { getAdminFirestore } from "@/lib/firebase/admin";
import { describeEstimate } from "@/lib/pricing/estimate";
import {
  createProjectRequestsRepository,
  type ProjectRequestsRepository,
} from "@/lib/repositories/project-requests-repository";
import {
  createInMemoryRateLimiter,
  type RateLimiter,
} from "@/lib/services/rate-limiter";
import type { ProjectRequestSubmission } from "@/lib/types/models";
import { projectRequestSchema } from "@/lib/validation/project-request";

export class RateLimitExceededError extends Error {
  constructor() {
    super("Too many project requests from this client.");
    this.name = "RateLimitExceededError";
  }
}

type ProjectRequestServiceDependencies = {
  projectRequests: Pick<ProjectRequestsRepository, "create">;
  rateLimiter: RateLimiter;
  now: () => Date;
};

type SubmitProjectRequest = {
  submission: ProjectRequestSubmission;
  uid: string | null;
  // Identifies the sender for rate limiting, usually the client IP.
  clientKey: string;
};

export const createProjectRequestService = ({
  projectRequests,
  rateLimiter,
  now,
}: ProjectRequestServiceDependencies) => {
  const submit = async ({
    submission,
    uid,
    clientKey,
  }: SubmitProjectRequest) => {
    if (!(await rateLimiter.tryConsume(clientKey))) {
      throw new RateLimitExceededError();
    }

    const { honeypot, priceSelection, ...input } = submission;
    // Bots get the same success response as people, so they learn nothing.
    if (honeypot !== "") return;

    await projectRequests.create(
      projectRequestSchema.parse({
        ...input,
        estimate: priceSelection && describeEstimate(priceSelection),
        uid,
        status: "new",
        createdAt: now(),
      }),
    );
  };

  return { submit };
};

export type ProjectRequestService = ReturnType<
  typeof createProjectRequestService
>;

const submissionsPerClient = { limit: 5, windowMs: 10 * 60 * 1000 };

let projectRequestService: ProjectRequestService | undefined;

export const getProjectRequestService = () => {
  projectRequestService ??= createProjectRequestService({
    projectRequests: createProjectRequestsRepository(getAdminFirestore()),
    rateLimiter: createInMemoryRateLimiter(submissionsPerClient),
    now: () => new Date(),
  });
  return projectRequestService;
};
