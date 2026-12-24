import "server-only";
import { getAdminFirestore } from "@/lib/firebase/admin";
import {
  createProjectRequestsRepository,
  type ProjectRequestsRepository,
} from "@/lib/repositories/project-requests-repository";
import {
  createUsersRepository,
  type UsersRepository,
} from "@/lib/repositories/users-repository";
import {
  AccountNotFoundError,
  type SessionUser,
} from "@/lib/services/auth-service";

// Deleted, or given to an account since the admin opened the page.
export class RequestNotLinkableError extends Error {
  constructor(projectRequestId: string) {
    super(`Project request ${projectRequestId} is not a guest's request.`);
    this.name = "RequestNotLinkableError";
  }
}

type AccountLinkingServiceDependencies = {
  projectRequests: Pick<
    ProjectRequestsRepository,
    "listGuestRequestsByEmail" | "assignToAccount"
  >;
  users: Pick<UsersRepository, "findByEmail">;
};

export const createAccountLinkingService = ({
  projectRequests,
  users,
}: AccountLinkingServiceDependencies) => {
  // Anyone can sign up with any address, so only a verified one proves the
  // requests sent from it are theirs. Admins skip verification elsewhere,
  // but not here.
  const linkOwnRequests = async ({
    uid,
    email,
    emailVerified,
  }: Pick<SessionUser, "uid" | "email" | "emailVerified">): Promise<void> => {
    if (!email || !emailVerified) return;
    const requests = await projectRequests.listGuestRequestsByEmail(
      email.toLowerCase(),
    );
    await Promise.all(
      requests.map(({ id }) => projectRequests.assignToAccount(id, uid)),
    );
  };

  // For a client who signed up with another address than they wrote from.
  // Callers must have checked the admin claim.
  const linkToAccount = async (
    projectRequestId: string,
    email: string,
  ): Promise<void> => {
    const user = await users.findByEmail(email);
    if (!user) throw new AccountNotFoundError(email);
    if (!(await projectRequests.assignToAccount(projectRequestId, user.id))) {
      throw new RequestNotLinkableError(projectRequestId);
    }
  };

  return { linkOwnRequests, linkToAccount };
};

export type AccountLinkingService = ReturnType<
  typeof createAccountLinkingService
>;

export const getAccountLinkingService = (): AccountLinkingService => {
  const db = getAdminFirestore();
  return createAccountLinkingService({
    projectRequests: createProjectRequestsRepository(db),
    users: createUsersRepository(db),
  });
};
