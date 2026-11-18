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

// gRPC's ALREADY_EXISTS, which `create` throws when the document is there.
const alreadyExistsCode = 6;

const isAlreadyExists = (error: unknown) =>
  typeof error === "object" &&
  error !== null &&
  "code" in error &&
  error.code === alreadyExistsCode;

// The admin list shows recent requests; older ones stay in Firestore.
const recentRequestLimit = 100;

export const createDemoAccessRequestsRepository = (db: Firestore) => {
  const requests = createEntityCollection(
    db,
    "demoAccessRequests",
    demoAccessRequestSchema,
  );
  const { collection } = requests;

  // Keyed by the call and created atomically, so a call that asks twice, even
  // from two turns at once, still leaves one request. The first one stands.
  const createForCall = async (
    callId: string,
    data: z.input<typeof demoAccessRequestSchema>,
  ): Promise<DemoAccessRequest> => {
    const request = { ...demoAccessRequestSchema.parse(data), id: callId };
    try {
      await collection.doc(callId).create(request);
      return request;
    } catch (error) {
      if (!isAlreadyExists(error)) throw error;
      const existing = await requests.findById(callId);
      if (!existing) throw error;
      return existing;
    }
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
    createForCall,
    listRecent,
    updateStatus,
  };
};

export type DemoAccessRequestsRepository = ReturnType<
  typeof createDemoAccessRequestsRepository
>;
