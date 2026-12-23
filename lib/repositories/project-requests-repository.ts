import "server-only";
import type { Firestore, Transaction } from "firebase-admin/firestore";
import { z } from "zod";
import { createEntityCollection } from "@/lib/repositories/entity-collection";
import type {
  PaymentRequest,
  ProjectRequest,
  ProjectRequestStatus,
} from "@/lib/types/models";
import { paymentRequestSchema } from "@/lib/validation/payment-request";
import { paymentSchema } from "@/lib/validation/payment";
import {
  projectRequestSchema,
  projectRequestStatuses,
} from "@/lib/validation/project-request";
import { subscriptionSchema } from "@/lib/validation/subscription";
import { stripeCustomerIdSchema, userSchema } from "@/lib/validation/user";

type RequestWithPayment = {
  request: ProjectRequest;
  paymentRequest?: PaymentRequest;
};

const statusSchema = z.enum(projectRequestStatuses);

export const createProjectRequestsRepository = (db: Firestore) => {
  const projectRequests = createEntityCollection(
    db,
    "projectRequests",
    projectRequestSchema,
  );
  const { collection } = projectRequests;
  const paymentRequests = createEntityCollection(
    db,
    "paymentRequests",
    paymentRequestSchema,
  );
  const payments = createEntityCollection(db, "payments", paymentSchema);
  const subscriptions = createEntityCollection(
    db,
    "subscriptions",
    subscriptionSchema,
  );
  const users = createEntityCollection(db, "users", userSchema);

  const listAll = () =>
    projectRequests.list(collection.orderBy("createdAt", "desc"));

  const listByUid = (uid: string) =>
    projectRequests.list(
      collection.where("uid", "==", uid).orderBy("createdAt", "desc"),
    );

  const listByStatus = (status: ProjectRequestStatus) =>
    projectRequests.list(
      collection
        .where("status", "==", statusSchema.parse(status))
        .orderBy("createdAt", "desc"),
    );

  // `update` skips the converter, so values are validated here instead.
  const updateStatus = async (id: string, status: ProjectRequestStatus) => {
    await collection.doc(id).update({ status: statusSchema.parse(status) });
  };

  const setStripeCustomerId = async (id: string, customerId: string) => {
    await collection
      .doc(id)
      .update({ stripeCustomerId: stripeCustomerIdSchema.parse(customerId) });
  };

  // Equality filters only, so Firestore needs no composite index for it.
  const listGuestRequestsByEmail = (email: string) =>
    projectRequests.list(
      collection.where("uid", "==", null).where("email", "==", email),
    );

  // Like update, but a payment request the change asks for is stored in the
  // same transaction, so neither can exist without the other.
  const updateWithPaymentRequest = (
    id: string,
    change: (stored: ProjectRequest) => RequestWithPayment,
  ): Promise<ProjectRequest | undefined> =>
    db.runTransaction(async (transaction) => {
      const document = collection.doc(id);
      const stored = (await transaction.get(document)).data();
      if (!stored) return undefined;

      const { request, paymentRequest } = change(stored);
      transaction.set(document, request);
      if (paymentRequest) {
        transaction.set(
          paymentRequests.collection.doc(paymentRequest.id),
          paymentRequest,
        );
      }
      return request;
    });

  // The project's payments and plans that no account owns yet.
  const readGuestRecords = async (transaction: Transaction, id: string) => {
    const [linkedPayments, linkedPlans] = await Promise.all([
      transaction.get(payments.collection.where("projectRequestId", "==", id)),
      transaction.get(
        subscriptions.collection.where("projectRequestId", "==", id),
      ),
    ]);
    return [...linkedPayments.docs, ...linkedPlans.docs]
      .filter((snapshot) => snapshot.data().uid === null)
      .map(({ ref }) => db.doc(ref.path));
  };

  // Gives a guest's request to an account, along with the payments and plans
  // made for it. The account takes over the request's Stripe customer when it
  // has none, so its next payment uses the same one. Resolves to false when
  // the request is missing or already belongs to someone.
  const assignToAccount = (id: string, uid: string): Promise<boolean> =>
    db.runTransaction(async (transaction) => {
      const document = collection.doc(id);
      const userDocument = users.collection.doc(uid);
      const [requestSnapshot, userSnapshot, guestRecords] = await Promise.all([
        transaction.get(document),
        transaction.get(userDocument),
        readGuestRecords(transaction, id),
      ]);
      const request = requestSnapshot.data();
      if (!request || request.uid !== null) return false;

      transaction.set(document, { ...request, uid });
      for (const record of guestRecords) transaction.update(record, { uid });
      const user = userSnapshot.data();
      if (user && !user.stripeCustomerId && request.stripeCustomerId) {
        transaction.set(userDocument, {
          ...user,
          stripeCustomerId: request.stripeCustomerId,
        });
      }
      return true;
    });

  // For a webhook that looked up the owner just before the request was
  // linked, and so stored a payment or plan as a guest's just after.
  const claimGuestRecords = (id: string): Promise<void> =>
    db.runTransaction(async (transaction) => {
      const [requestSnapshot, guestRecords] = await Promise.all([
        transaction.get(collection.doc(id)),
        readGuestRecords(transaction, id),
      ]);
      const uid = requestSnapshot.data()?.uid;
      if (!uid) return;
      for (const record of guestRecords) transaction.update(record, { uid });
    });

  return {
    create: projectRequests.create,
    findById: projectRequests.findById,
    update: projectRequests.update,
    delete: projectRequests.remove,
    listAll,
    listByUid,
    listByStatus,
    listGuestRequestsByEmail,
    updateWithPaymentRequest,
    assignToAccount,
    claimGuestRecords,
    updateStatus,
    setStripeCustomerId,
  };
};

export type ProjectRequestsRepository = ReturnType<
  typeof createProjectRequestsRepository
>;
