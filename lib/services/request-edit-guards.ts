import "server-only";
import type { ProjectRequestsRepository } from "@/lib/repositories/project-requests-repository";
import type { UsersRepository } from "@/lib/repositories/users-repository";
import { findProjectRequestOrThrow } from "@/lib/services/project-request-errors";
import {
  ProjectOfAnotherClientError,
  RequestCheckoutStartedError,
  RequestCheckoutUnknownError,
} from "@/lib/services/request-edit-errors";
import type {
  PortalRequestKind,
  StripeGateway,
} from "@/lib/stripe/stripe-gateway";

type RequestEditGuardDependencies = {
  users: Pick<UsersRepository, "findById">;
  projectRequests: Pick<ProjectRequestsRepository, "findById">;
  stripe: Pick<StripeGateway, "listPortalRequestCheckouts">;
};

type PortalRequest = { kind: PortalRequestKind; id: string; uid: string };

// Checks shared by the admin's payment and plan request edits.
export const createRequestEditGuards = ({
  users,
  projectRequests,
  stripe,
}: RequestEditGuardDependencies) => {
  const ensureProjectOfClient = async (
    uid: string,
    projectRequestId: string,
  ): Promise<void> => {
    const project = await findProjectRequestOrThrow(
      projectRequests,
      projectRequestId,
    );
    if (project.uid !== uid) {
      throw new ProjectOfAnotherClientError(projectRequestId, uid);
    }
  };

  const listCheckouts = async (
    customerId: string,
    { kind, id }: PortalRequest,
  ) => {
    try {
      return await stripe.listPortalRequestCheckouts(customerId, kind, id);
    } catch (error) {
      throw new RequestCheckoutUnknownError(id, { cause: error });
    }
  };

  // An open Checkout keeps the price it was created with, and a completed
  // one is already charging it, so the charge can't change under either.
  // Refusing beats expiring the open one: the client may be on its page,
  // and Stripe can't expire one they just completed. A client with no
  // customer has never reached Checkout.
  const ensureNoCheckoutStarted = async ({
    kind,
    id,
    uid,
  }: PortalRequest): Promise<void> => {
    const customerId = (await users.findById(uid))?.stripeCustomerId;
    if (!customerId) return;
    const checkouts = await listCheckouts(customerId, { kind, id, uid });
    const isStarted = checkouts.some(
      ({ status }) => status === "open" || status === "complete",
    );
    if (isStarted) throw new RequestCheckoutStartedError(id);
  };

  return { ensureProjectOfClient, ensureNoCheckoutStarted };
};

export type RequestEditGuards = ReturnType<typeof createRequestEditGuards>;
