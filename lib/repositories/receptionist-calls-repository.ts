import "server-only";
import type { Firestore } from "firebase-admin/firestore";
import { createEntityCollection } from "@/lib/repositories/entity-collection";
import type { ReceptionistCall } from "@/lib/types/models";
import { receptionistCallSchema } from "@/lib/validation/receptionist";

// The admin list shows recent calls; older ones stay in Firestore.
const recentCallLimit = 100;

export const createReceptionistCallsRepository = (db: Firestore) => {
  const calls = createEntityCollection(
    db,
    "receptionistCalls",
    receptionistCallSchema,
  );
  const { collection } = calls;

  // Callers pick the id, because it doubles as the caller's only credential.
  const create = (call: ReceptionistCall) => calls.save(call);

  // Lands only if nothing else saved this call since `previous` was read, so
  // two turns racing on one call can't overwrite each other's transcript.
  const saveIfUnchanged = (
    call: ReceptionistCall,
    previous: ReceptionistCall,
  ): Promise<boolean> =>
    calls.replaceIf(
      call,
      (stored) =>
        stored?.turnCount === previous.turnCount &&
        stored.status === previous.status,
    );

  const listRecent = () =>
    calls.list(collection.orderBy("startedAt", "desc").limit(recentCallLimit));

  return { create, findById: calls.findById, saveIfUnchanged, listRecent };
};

export type ReceptionistCallsRepository = ReturnType<
  typeof createReceptionistCallsRepository
>;
