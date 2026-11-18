import "server-only";
import type { Firestore } from "firebase-admin/firestore";
import { z } from "zod";
import { createEntityCollection } from "@/lib/repositories/entity-collection";
import type { DemoGrant, ReceptionistCall } from "@/lib/types/models";
import {
  demoChatUsageSchema,
  demoGrantSchema,
} from "@/lib/validation/demo-access";
import { receptionistCallSchema } from "@/lib/validation/receptionist";

type ChargeCall = {
  callId: string;
  grantId: string;
  // How many minutes the call has cost in all, read from the stored call.
  billableMinutes: (call: ReceptionistCall) => number;
};

export const createDemoChatUsageRepository = (db: Firestore) => {
  const calls = createEntityCollection(
    db,
    "receptionistCalls",
    receptionistCallSchema,
  ).collection;
  const grants = createEntityCollection(
    db,
    "demoGrants",
    demoGrantSchema,
  ).collection;
  // One document per chat call, keyed by its id, holding what it has been
  // charged so far, so charging the same time twice adds nothing.
  const usage = createEntityCollection(
    db,
    "demoChatUsage",
    demoChatUsageSchema,
  ).collection;

  // Adds whatever the call has cost since its last charge to the grant's
  // minutes used, in one transaction, so racing requests can't double-charge
  // or lose time. Answers undefined when the call doesn't run under the grant.
  const chargeCall = ({
    callId,
    grantId,
    billableMinutes,
  }: ChargeCall): Promise<DemoGrant | undefined> =>
    db.runTransaction(async (transaction) => {
      const [callSnapshot, grantSnapshot, usageSnapshot] = await Promise.all([
        transaction.get(calls.doc(callId)),
        transaction.get(grants.doc(grantId)),
        transaction.get(usage.doc(callId)),
      ]);
      const call = callSnapshot.data();
      const grant = grantSnapshot.data();
      if (!call || !grant || call.grantId !== grantId) return undefined;

      const charged = usageSnapshot.data()?.minutes ?? 0;
      const minutes = Math.max(billableMinutes(call), charged);
      if (minutes === charged) return grant;

      const minutesUsed = grant.minutesUsed + (minutes - charged);
      // `update` skips the converter, so the value is validated here instead.
      transaction.update(grants.doc(grantId), {
        minutesUsed: z.number().min(0).parse(minutesUsed),
      });
      transaction.set(usage.doc(callId), { id: callId, grantId, minutes });
      return { ...grant, minutesUsed };
    });

  return { chargeCall };
};

export type DemoChatUsageRepository = ReturnType<
  typeof createDemoChatUsageRepository
>;
