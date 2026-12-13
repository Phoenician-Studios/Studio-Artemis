import "server-only";
import type { Firestore } from "firebase-admin/firestore";
import { createEntityCollection } from "@/lib/repositories/entity-collection";
import type { PaymentRequest } from "@/lib/types/models";
import { paymentSchema } from "@/lib/validation/payment";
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
  const payments = createEntityCollection(db, "payments", paymentSchema);

  // Like update, but every payment made for the request (Stripe's and the
  // studio's) is moved to the request's project in the same transaction, so
  // a project never shows a request without its money, or the reverse.
  const updateWithPayments = (
    id: string,
    change: (stored: PaymentRequest) => PaymentRequest | undefined,
  ): Promise<PaymentRequest | undefined> =>
    db.runTransaction(async (transaction) => {
      const document = collection.doc(id);
      const stored = (await transaction.get(document)).data();
      const changed = stored && change(stored);
      if (!changed) return undefined;
      const linked = await transaction.get(
        payments.collection.where("paymentRequestId", "==", id),
      );

      transaction.set(document, changed);
      const { projectRequestId } = changed;
      for (const payment of linked.docs) {
        if (payment.data().projectRequestId === projectRequestId) continue;
        transaction.set(payment.ref, { ...payment.data(), projectRequestId });
      }
      return changed;
    });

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
    updateWithPayments,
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
