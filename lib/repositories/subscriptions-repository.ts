import "server-only";
import type { FirestoreClient } from "@/lib/firebase/firestore-rest";
import { createEntityCollection } from "@/lib/repositories/entity-collection";
import { subscriptionSchema } from "@/lib/validation/subscription";

// Keyed by the Stripe subscription id so every webhook updates one document.
export const createSubscriptionsRepository = (db: FirestoreClient) => {
  const subscriptions = createEntityCollection(
    db,
    "subscriptions",
    subscriptionSchema,
  );
  const listAll = () =>
    subscriptions.list({
      orderBy: { field: "currentPeriodEnd", direction: "desc" },
    });

  const listByUid = (uid: string) =>
    subscriptions.list({
      where: [{ field: "uid", equals: uid }],
      orderBy: { field: "currentPeriodEnd", direction: "desc" },
    });

  return {
    findById: subscriptions.findById,
    save: subscriptions.save,
    replaceIf: subscriptions.replaceIf,
    listAll,
    listByUid,
  };
};

export type SubscriptionsRepository = ReturnType<
  typeof createSubscriptionsRepository
>;
