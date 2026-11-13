import "server-only";
import type { FirestoreClient } from "@/lib/firebase/firestore-rest";
import { createEntityCollection } from "@/lib/repositories/entity-collection";
import { paymentSchema } from "@/lib/validation/payment";

// The caller picks the id (the Checkout Session or invoice id) so webhook
// retries overwrite one document instead of creating duplicates.
export const createPaymentsRepository = (db: FirestoreClient) => {
  const payments = createEntityCollection(db, "payments", paymentSchema);
  const listAll = () =>
    payments.list({ orderBy: { field: "createdAt", direction: "desc" } });

  const listByUid = (uid: string) =>
    payments.list({
      where: [{ field: "uid", equals: uid }],
      orderBy: { field: "createdAt", direction: "desc" },
    });

  const listByProjectRequestId = (projectRequestId: string) =>
    payments.list({
      where: [{ field: "projectRequestId", equals: projectRequestId }],
      orderBy: { field: "createdAt", direction: "desc" },
    });

  return {
    findById: payments.findById,
    save: payments.save,
    replaceIf: payments.replaceIf,
    listAll,
    listByUid,
    listByProjectRequestId,
  };
};

export type PaymentsRepository = ReturnType<typeof createPaymentsRepository>;
