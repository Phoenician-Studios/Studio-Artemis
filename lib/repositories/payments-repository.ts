import "server-only";
import type { Firestore } from "firebase-admin/firestore";
import { createEntityCollection } from "@/lib/repositories/entity-collection";
import { paymentSchema } from "@/lib/validation/payment";

// Stripe payments use the Checkout Session or invoice id, so webhook retries
// overwrite one document instead of creating duplicates. The payment of a
// request the studio recorded as paid uses `request-<request id>` for the
// same reason; other manual payments get Firestore's generated ids. Neither
// looks like Stripe's.
export const createPaymentsRepository = (db: Firestore) => {
  const payments = createEntityCollection(db, "payments", paymentSchema);
  const { collection } = payments;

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
