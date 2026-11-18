import "server-only";
import type { Firestore } from "firebase-admin/firestore";
import { z } from "zod";
import { createEntityCollection } from "@/lib/repositories/entity-collection";
import type { DemoPhoneCall } from "@/lib/types/models";
import { demoPhoneCallSchema } from "@/lib/validation/demo-phone";

type Counts = Partial<Pick<DemoPhoneCall, "codeAttempts" | "silences">>;

type AttachedCall = Required<Pick<DemoPhoneCall, "grantId" | "callId">>;

const countsSchema = demoPhoneCallSchema
  .pick({ codeAttempts: true, silences: true })
  .partial();

const attachedCallSchema = demoPhoneCallSchema
  .pick({ grantId: true, callId: true })
  .required();

// The voice webhook and the status callback can run at once when a caller
// hangs up mid-step, so each writes only its own fields, and the two
// hand-offs between them (attaching the call, hanging up) are transactions.
// `update` skips the converter, so values are validated here instead.
export const createDemoPhoneCallsRepository = (db: Firestore) => {
  const phoneCalls = createEntityCollection(
    db,
    "demoPhoneCalls",
    demoPhoneCallSchema,
  );
  const { collection } = phoneCalls;

  // Keeps a call already on record, so a repeated webhook resets nothing.
  const createIfMissing = (phoneCall: DemoPhoneCall): Promise<void> =>
    db.runTransaction(async (transaction) => {
      const document = collection.doc(phoneCall.id);
      if ((await transaction.get(document)).exists) return;
      transaction.set(document, phoneCall);
    });

  const updateCounts = async (callSid: string, counts: Counts) => {
    await collection.doc(callSid).update(countsSchema.parse(counts));
  };

  // The first call attached stays: a call that loses a race with an
  // overlapping delivery is not attached, and nobody else will end it. Nor
  // will anyone end one attached after the caller hung up.
  const attachCall = (
    callSid: string,
    attached: AttachedCall,
  ): Promise<{ attached: boolean; hungUp: boolean }> =>
    db.runTransaction(async (transaction) => {
      const document = collection.doc(callSid);
      const stored = (await transaction.get(document)).data();
      const hungUp = stored?.hungUpAt !== undefined;
      if (stored?.callId) return { attached: false, hungUp };
      transaction.update(document, attachedCallSchema.parse(attached));
      return { attached: true, hungUp };
    });

  // Records the hang-up once and answers the call as it then stands, so a
  // call attached before it is ended here and one attached after it is ended
  // by the code step.
  const markHungUp = (
    callSid: string,
    at: Date,
  ): Promise<DemoPhoneCall | undefined> =>
    db.runTransaction(async (transaction) => {
      const document = collection.doc(callSid);
      const stored = (await transaction.get(document)).data();
      if (!stored || stored.hungUpAt) return stored;
      const hungUpAt = z.date().parse(at);
      transaction.update(document, { hungUpAt });
      return { ...stored, hungUpAt };
    });

  const markFinalized = async (callSid: string, at: Date) => {
    await collection.doc(callSid).update({ finalizedAt: z.date().parse(at) });
  };

  return {
    findByCallSid: phoneCalls.findById,
    createIfMissing,
    updateCounts,
    attachCall,
    markHungUp,
    markFinalized,
  };
};

export type DemoPhoneCallsRepository = ReturnType<
  typeof createDemoPhoneCallsRepository
>;
