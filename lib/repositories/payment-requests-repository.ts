import "server-only";
import type { Firestore } from "firebase-admin/firestore";
import { createEntityCollection } from "@/lib/repositories/entity-collection";
import {
  duePaymentRequestStatus,
  paymentRequestSchema,
} from "@/lib/validation/payment-request";

export const createPaymentRequestsRepository = (db: Firestore) => {
  const paymentRequests = createEntityCollection(
    db,
    "paymentRequests",
    paymentRequestSchema,
  );
  const { collection } = paymentRequests;

  const listByUid = (uid: string) =>
    paymentRequests.list(
      collection.where("uid", "==", uid).orderBy("createdAt", "desc"),
    );

  const listByProjectRequestId = (projectRequestId: string) =>
    paymentRequests.list(
      collection
        .where("projectRequestId", "==", projectRequestId)
        .orderBy("createdAt", "desc"),
    );

  // Every request that bills work items, across clients. A != filter skips
  // documents without the field, so older requests aren't read.
  const listBillingWorkItems = () =>
    paymentRequests.list(collection.where("workItemIds", "!=", null));

  // A lone array-contains filter, so Firestore needs no composite index.
  const listByWorkItemId = (workItemId: string) =>
    paymentRequests.list(
      collection.where("workItemIds", "array-contains", workItemId),
    );

  // Equality filters only, so Firestore needs no composite index for it.
  const countDueByUid = async (uid: string): Promise<number> => {
    const snapshot = await collection
      .where("uid", "==", uid)
      .where("status", "==", duePaymentRequestStatus)
      .count()
      .get();
    return snapshot.data().count;
  };

  return {
    create: paymentRequests.create,
    findById: paymentRequests.findById,
    update: paymentRequests.update,
    listByUid,
    listByProjectRequestId,
    listBillingWorkItems,
    listByWorkItemId,
    countDueByUid,
  };
};

export type PaymentRequestsRepository = ReturnType<
  typeof createPaymentRequestsRepository
>;
