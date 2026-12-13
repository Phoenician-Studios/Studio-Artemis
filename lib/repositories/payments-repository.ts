import "server-only";
import type { Firestore } from "firebase-admin/firestore";
import { createEntityCollection } from "@/lib/repositories/entity-collection";
import type { Payment, PaymentData, PaymentRequest } from "@/lib/types/models";
import { paymentSchema } from "@/lib/validation/payment";
import { paymentRequestSchema } from "@/lib/validation/payment-request";

// Where a payment is saved: `id` undefined gets a generated one.
export type PaymentPlacement = { id: string | undefined; payment: PaymentData };

export type PaymentRelocation =
  { status: "saved"; payment: Payment } | { status: "taken" };

// Stripe payments use the Checkout Session or invoice id, so webhook retries
// overwrite one document instead of creating duplicates. A manual payment
// linked to Stripe takes the id the webhook would give that payment, so a
// late webhook finds the studio's record there instead of adding a second.
// The payment of a request the studio recorded as paid uses
// `request-<request id>`; other manual payments get Firestore's generated
// ids.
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

  // Saves the payment `place` builds from the one stored under `fromId`
  // (undefined for a new payment) at the id it picks, removing the old
  // document if the id changed. The new id is read in the same transaction,
  // so of two saves claiming one id, only the first gets it; the other, or
  // one finding any other payment there, writes nothing.
  const relocate = (
    fromId: string | undefined,
    place: (stored: Payment | undefined) => PaymentPlacement,
  ): Promise<PaymentRelocation> =>
    db.runTransaction(async (transaction) => {
      const from = fromId ? collection.doc(fromId) : undefined;
      const stored = from && (await transaction.get(from)).data();
      const { id, payment } = place(stored);
      const to = id ? collection.doc(id) : collection.doc();
      if (to.id !== fromId && (await transaction.get(to)).exists) {
        return { status: "taken" } as const;
      }

      const saved: Payment = { ...payment, id: to.id };
      transaction.set(to, saved);
      if (from && to.id !== from.id) transaction.delete(from);
      return { status: "saved", payment: saved } as const;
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
    relocate,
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
