import "server-only";
import type { Firestore } from "firebase-admin/firestore";
import { createEntityCollection } from "@/lib/repositories/entity-collection";
import {
  dueSubscriptionRequestStatuses,
  subscriptionRequestSchema,
} from "@/lib/validation/subscription-request";

export const createSubscriptionRequestsRepository = (db: Firestore) => {
  const subscriptionRequests = createEntityCollection(
    db,
    "subscriptionRequests",
    subscriptionRequestSchema,
  );
  const { collection } = subscriptionRequests;

  const listByUid = (uid: string) =>
    subscriptionRequests.list(
      collection.where("uid", "==", uid).orderBy("createdAt", "desc"),
    );

  const listByProjectRequestId = (projectRequestId: string) =>
    subscriptionRequests.list(
      collection
        .where("projectRequestId", "==", projectRequestId)
        .orderBy("createdAt", "desc"),
    );

  // Equality and `in` filters only, so Firestore needs no composite index.
  const countDueByUid = async (uid: string): Promise<number> => {
    const snapshot = await collection
      .where("uid", "==", uid)
      .where("status", "in", [...dueSubscriptionRequestStatuses])
      .count()
      .get();
    return snapshot.data().count;
  };

  return {
    create: subscriptionRequests.create,
    findById: subscriptionRequests.findById,
    update: subscriptionRequests.update,
    listByUid,
    listByProjectRequestId,
    countDueByUid,
  };
};

export type SubscriptionRequestsRepository = ReturnType<
  typeof createSubscriptionRequestsRepository
>;
