import "server-only";
import type { FirestoreClient } from "@/lib/firebase/firestore-rest";
import { z } from "zod";
import { createEntityCollection } from "@/lib/repositories/entity-collection";
import type { ProjectRequestStatus } from "@/lib/types/models";
import {
  projectRequestSchema,
  projectRequestStatuses,
} from "@/lib/validation/project-request";
import { stripeCustomerIdSchema } from "@/lib/validation/user";

const statusSchema = z.enum(projectRequestStatuses);

export const createProjectRequestsRepository = (db: FirestoreClient) => {
  const projectRequests = createEntityCollection(
    db,
    "projectRequests",
    projectRequestSchema,
  );
  const listAll = () =>
    projectRequests.list({
      orderBy: { field: "createdAt", direction: "desc" },
    });

  const listByUid = (uid: string) =>
    projectRequests.list({
      where: [{ field: "uid", equals: uid }],
      orderBy: { field: "createdAt", direction: "desc" },
    });

  const listByStatus = (status: ProjectRequestStatus) =>
    projectRequests.list({
      where: [{ field: "status", equals: statusSchema.parse(status) }],
      orderBy: { field: "createdAt", direction: "desc" },
    });

  // Field updates skip the schema, so values are validated here instead.
  const updateStatus = async (id: string, status: ProjectRequestStatus) => {
    await projectRequests.updateFields(id, {
      status: statusSchema.parse(status),
    });
  };

  const setStripeCustomerId = async (id: string, customerId: string) => {
    await projectRequests.updateFields(id, {
      stripeCustomerId: stripeCustomerIdSchema.parse(customerId),
    });
  };

  return {
    create: projectRequests.create,
    findById: projectRequests.findById,
    listAll,
    listByUid,
    listByStatus,
    updateStatus,
    setStripeCustomerId,
  };
};

export type ProjectRequestsRepository = ReturnType<
  typeof createProjectRequestsRepository
>;
