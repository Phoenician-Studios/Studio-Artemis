import "server-only";
import type {
  Firestore,
  QuerySnapshot,
  Transaction,
} from "firebase-admin/firestore";
import type { RequestPaymentSync } from "@/lib/payment-requests/request-payment";
import { createEntityCollection } from "@/lib/repositories/entity-collection";
import type { Payment, PaymentRequest } from "@/lib/types/models";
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

  const linkedPayments = (transaction: Transaction, paymentRequestId: string) =>
    transaction.get(
      payments.collection.where("paymentRequestId", "==", paymentRequestId),
    );

  // Writes the request's own payment as `sync` derives it from the request
  // read in this transaction, or deletes it, and deletes the payments it
  // supersedes. Returns the ids it wrote or deleted.
  const writeRequestPayment = (
    transaction: Transaction,
    paymentRequestId: string,
    request: PaymentRequest | undefined,
    linked: QuerySnapshot<Payment>,
    sync: RequestPaymentSync,
  ): Set<string> => {
    const ownId = sync.paymentIdOf(paymentRequestId);
    const own = payments.collection.doc(ownId);
    const payment = request && sync.paymentOf(request);
    if (payment) {
      transaction.set(own, { ...payment, id: ownId });
    } else {
      transaction.delete(own);
    }
    const superseded = linked.docs.filter(
      (document) => document.id !== ownId && sync.supersedes(document.data()),
    );
    for (const document of superseded) transaction.delete(document.ref);
    return new Set([ownId, ...superseded.map(({ id }) => id)]);
  };

  // Brings the request's manual payment in step with the request as stored
  // now, so a sync that runs late can only ever write what the latest save
  // says.
  const reconcilePayment = (
    id: string,
    sync: RequestPaymentSync,
  ): Promise<void> =>
    db.runTransaction(async (transaction) => {
      const request = (await transaction.get(collection.doc(id))).data();
      const linked = await linkedPayments(transaction, id);
      writeRequestPayment(transaction, id, request, linked, sync);
    });

  // Like update, but in the same transaction the request's manual payment is
  // brought in step with the change, and every other payment made for it
  // (Stripe's included) is moved to the request's project, so a project
  // never shows a request without its money, or the reverse.
  const updateWithPayments = (
    id: string,
    change: (stored: PaymentRequest) => PaymentRequest | undefined,
    sync: RequestPaymentSync,
  ): Promise<PaymentRequest | undefined> =>
    db.runTransaction(async (transaction) => {
      const document = collection.doc(id);
      const stored = (await transaction.get(document)).data();
      const changed = stored && change(stored);
      if (!changed) return undefined;
      const linked = await linkedPayments(transaction, id);

      transaction.set(document, changed);
      const written = writeRequestPayment(
        transaction,
        id,
        changed,
        linked,
        sync,
      );
      const { projectRequestId } = changed;
      for (const payment of linked.docs) {
        if (written.has(payment.id)) continue;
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
    reconcilePayment,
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
