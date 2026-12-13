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
import { ClientNotFoundError } from "@/lib/services/admin-client-service";
import type { AdminProjectInput, User } from "@/lib/types/models";
import { maxProjectRequestNameLength } from "@/lib/validation/project-request";

type AdminProjectServiceDependencies = {
  users: Pick<UsersRepository, "findById">;
  projectRequests: Pick<ProjectRequestsRepository, "create">;
  now: () => Date;
};

// A request needs a name; accounts made with email alone have none. Account
// names and emails may run longer than a request's name allows, so the name is
// cut to fit rather than failing the save.
const projectNameFor = ({
  displayName,
  email,
}: Pick<User, "displayName" | "email">) =>
  (displayName ?? email).trim().slice(0, maxProjectRequestNameLength);

// Callers must have checked the admin claim. Unlike the public wizard there is
// no rate limit or honeypot: the admin is trusted and signed in.
export const createAdminProjectService = ({
  users,
  projectRequests,
  now,
}: AdminProjectServiceDependencies) => {
  // Stored as a project request on the client's account, so it shows on their
  // Projects tab and in the admin lists like one they sent themselves.
  const addProjectForClient = async (
    uid: string,
    project: AdminProjectInput,
  ) => {
    const client = await users.findById(uid);
    if (!client) throw new ClientNotFoundError(uid);

    return projectRequests.create({
      ...project,
      uid,
      name: projectNameFor(client),
      email: client.email,
      createdAt: now(),
    });
  };

  return { addProjectForClient };
};

export type AdminProjectService = ReturnType<typeof createAdminProjectService>;

export const getAdminProjectService = (): AdminProjectService => {
  const db = getAdminFirestore();
  return createAdminProjectService({
    users: createUsersRepository(db),
    projectRequests: createProjectRequestsRepository(db),
    now: () => new Date(),
  });
};
