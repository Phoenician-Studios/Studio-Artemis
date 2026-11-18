import "server-only";
import type { Firestore } from "firebase-admin/firestore";
import { createEntityCollection } from "@/lib/repositories/entity-collection";
import { demoPhoneCallSchema } from "@/lib/validation/demo-phone";

// Twilio sends one webhook at a time per call, so plain overwrites are safe.
export const createDemoPhoneCallsRepository = (db: Firestore) => {
  const phoneCalls = createEntityCollection(
    db,
    "demoPhoneCalls",
    demoPhoneCallSchema,
  );
  return { findByCallSid: phoneCalls.findById, save: phoneCalls.save };
};

export type DemoPhoneCallsRepository = ReturnType<
  typeof createDemoPhoneCallsRepository
>;
