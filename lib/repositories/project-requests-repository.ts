import "server-only";
import type { Firestore } from "firebase-admin/firestore";
import { z } from "zod";
import { createEntityCollection } from "@/lib/repositories/entity-collection";
import type { ProjectRequestStatus } from "@/lib/types/models";
import {
  projectRequestSchema,
  projectRequestStatuses,
} from "@/lib/validation/project-request";

const statusSchema = z.enum(projectRequestStatuses);

export const createProjectRequestsRepository = (db: Firestore) => {
  const projectRequests = createEntityCollection(
    db,
    "projectRequests",
    projectRequestSchema,
  );
  const { collection } = projectRequests;

  const listAll = () =>
    projectRequests.list(collection.orderBy("createdAt", "desc"));

  const listByUid = (uid: string) =>
    projectRequests.list(
      collection.where("uid", "==", uid).orderBy("createdAt", "desc"),
    );

  // `update` skips the converter, so the status is validated here instead.
  const updateStatus = async (id: string, status: ProjectRequestStatus) => {
    await collection.doc(id).update({ status: statusSchema.parse(status) });
  };

  return {
    create: projectRequests.create,
    findById: projectRequests.findById,
    listAll,
    listByUid,
    updateStatus,
  };
};

export type ProjectRequestsRepository = ReturnType<
  typeof createProjectRequestsRepository
>;
