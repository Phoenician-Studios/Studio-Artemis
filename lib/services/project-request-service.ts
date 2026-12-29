import "server-only";
import { getAdminFirestore } from "@/lib/firebase/admin";
import { draftAgreement } from "@/lib/agreements/draft-agreement";
import { describeEstimate, servicesInPrice } from "@/lib/pricing/estimate";
import {
  createProjectRequestsRepository,
  type ProjectRequestsRepository,
} from "@/lib/repositories/project-requests-repository";
import { createRateLimitsRepository } from "@/lib/repositories/rate-limits-repository";
import {
  createRateLimiter,
  type RateLimiter,
} from "@/lib/services/rate-limiter";
import type { ContactRequest, ProjectRequest } from "@/lib/types/models";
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
  contact: ContactRequest;
  uid: string | null;
  // Identifies the sender for rate limiting, usually the client IP.
  clientKey: string;
};

export const createProjectRequestService = ({
  projectRequests,
  rateLimiter,
  now,
}: ProjectRequestServiceDependencies) => {
  // Resolves to nothing when the sender was a bot.
  const submit = async ({
    contact,
    uid,
    clientKey,
  }: SubmitProjectRequest): Promise<ProjectRequest | undefined> => {
    if (!(await rateLimiter.tryConsume(clientKey))) {
      throw new RateLimitExceededError();
    }

    const { honeypot, priceSelection, message, ...sender } = contact;
    // Bots get the same success response as people, so they learn nothing.
    if (honeypot !== "") return undefined;

    const createdAt = now();
    return projectRequests.create(
      projectRequestSchema.parse({
        ...sender,
        problem: message,
        services: priceSelection ? servicesInPrice(priceSelection) : [],
        estimate: priceSelection && describeEstimate(priceSelection),
        agreement: priceSelection && draftAgreement(priceSelection, createdAt),
        uid,
        status: "new",
        createdAt,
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
  if (projectRequestService) return projectRequestService;
  const db = getAdminFirestore();
  projectRequestService = createProjectRequestService({
    projectRequests: createProjectRequestsRepository(db),
    rateLimiter: createRateLimiter({
      rateLimits: createRateLimitsRepository(db),
      name: "contact",
      ...submissionsPerClient,
    }),
    now: () => new Date(),
  });
  return projectRequestService;
};
