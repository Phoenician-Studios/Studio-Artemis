import "server-only";
import type { Firestore } from "firebase-admin/firestore";
import { z } from "zod";
import { createEntityCollection } from "@/lib/repositories/entity-collection";
import type {
  DemoAccessRequest,
  DemoAccessRequestStatus,
} from "@/lib/types/models";
import {
  demoAccessRequestSchema,
  demoAccessRequestStatuses,
} from "@/lib/validation/demo-access";

const statusSchema = z.enum(demoAccessRequestStatuses);

// The admin list shows recent requests; older ones stay in Firestore.
const recentRequestLimit = 100;

export const createDemoAccessRequestsRepository = (db: Firestore) => {
  const requests = createEntityCollection(
    db,
    "demoAccessRequests",
    demoAccessRequestSchema,
  );
  const { collection } = requests;

  const findByCallId = async (
    callId: string,
  ): Promise<DemoAccessRequest | undefined> => {
    const [request] = await requests.list(
      collection.where("callId", "==", callId).limit(1),
    );
    return request;
  };

  const listRecent = () =>
    requests.list(
      collection.orderBy("createdAt", "desc").limit(recentRequestLimit),
    );

  // `update` skips the converter, so the value is validated here instead.
  const updateStatus = async (id: string, status: DemoAccessRequestStatus) => {
    await collection.doc(id).update({ status: statusSchema.parse(status) });
  };

  return {
    create: requests.create,
    findById: requests.findById,
    findByCallId,
    listRecent,
    updateStatus,
  };
};

export type DemoAccessRequestsRepository = ReturnType<
  typeof createDemoAccessRequestsRepository
>;
