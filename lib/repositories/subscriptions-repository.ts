import "server-only";
import type { Firestore } from "firebase-admin/firestore";
import { createEntityCollection } from "@/lib/repositories/entity-collection";
import { subscriptionSchema } from "@/lib/validation/subscription";

// Keyed by the Stripe subscription id so every webhook updates one document.
export const createSubscriptionsRepository = (db: Firestore) => {
  const subscriptions = createEntityCollection(
    db,
    "subscriptions",
    subscriptionSchema,
  );
  const { collection } = subscriptions;

  const listAll = () =>
    subscriptions.list(collection.orderBy("currentPeriodEnd", "desc"));

  const listByUid = (uid: string) =>
    subscriptions.list(
      collection.where("uid", "==", uid).orderBy("currentPeriodEnd", "desc"),
    );

  // Custom plans an admin set up from a request, whether or not the client
  // has an account.
  const listByProjectRequestId = (projectRequestId: string) =>
    subscriptions.list(
      collection
        .where("projectRequestId", "==", projectRequestId)
        .orderBy("currentPeriodEnd", "desc"),
    );

  return {
    findById: subscriptions.findById,
    save: subscriptions.save,
    replaceIf: subscriptions.replaceIf,
    listAll,
    listByUid,
    listByProjectRequestId,
  };
};

export type SubscriptionsRepository = ReturnType<
  typeof createSubscriptionsRepository
>;
