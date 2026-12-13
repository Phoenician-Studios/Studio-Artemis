import "server-only";
import type { Firestore } from "firebase-admin/firestore";
import { createEntityCollection } from "@/lib/repositories/entity-collection";
import type { Payment, PaymentRequest } from "@/lib/types/models";
import { paymentSchema } from "@/lib/validation/payment";
import { paymentRequestSchema } from "@/lib/validation/payment-request";

// Stripe payments use the Checkout Session or invoice id, so webhook retries
// overwrite one document instead of creating duplicates. The payment of a
// request the studio recorded as paid uses `request-<request id>` for the
// same reason; other manual payments get Firestore's generated ids. Neither
// looks like Stripe's.
export const createPaymentsRepository = (db: Firestore) => {
  const payments = createEntityCollection(db, "payments", paymentSchema);
  const { collection } = payments;
  const paymentRequests = createEntityCollection(
    db,
    "paymentRequests",
    paymentRequestSchema,
  );

  // Like upsert, but `change` also gets the payment's request as stored now
  // (undefined without an id, or once it is deleted). Reading it in the same
  // transaction means an admin moving the request to another project while
  // a webhook writes the payment forces a retry, so the payment can't be
  // filed under the project the request just left.
  const upsertWithRequest = (
    id: string,
    paymentRequestId: string | undefined,
    change: (
      stored: Payment | undefined,
      request: PaymentRequest | undefined,
    ) => Payment | undefined,
  ): Promise<Payment | undefined> =>
    db.runTransaction(async (transaction) => {
      const request = paymentRequestId
        ? (
            await transaction.get(
              paymentRequests.collection.doc(paymentRequestId),
            )
          ).data()
        : undefined;
      const document = collection.doc(id);
      const changed = change((await transaction.get(document)).data(), request);
      if (!changed) return undefined;

      transaction.set(document, changed);
      return changed;
    });

  const listAll = () => payments.list(collection.orderBy("createdAt", "desc"));

  const listByUid = (uid: string) =>
    payments.list(
      collection.where("uid", "==", uid).orderBy("createdAt", "desc"),
    );

  const listByProjectRequestId = (projectRequestId: string) =>
    payments.list(
      collection
        .where("projectRequestId", "==", projectRequestId)
        .orderBy("createdAt", "desc"),
    );

  // At most a few: one per Checkout attempt on the request.
  const listByPaymentRequestId = (paymentRequestId: string) =>
    payments.list(collection.where("paymentRequestId", "==", paymentRequestId));

  return {
    findById: payments.findById,
    save: payments.save,
    upsert: payments.upsert,
    upsertWithRequest,
    replaceIf: payments.replaceIf,
    create: payments.create,
    update: payments.update,
    remove: payments.remove,
    listAll,
    listByUid,
    listByProjectRequestId,
    listByPaymentRequestId,
  };
};

export type PaymentsRepository = ReturnType<typeof createPaymentsRepository>;
