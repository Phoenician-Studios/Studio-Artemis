import { beforeEach, describe, expect, it } from "vitest";
import { getAdminFirestore } from "@/lib/firebase/admin";
import { createDemoPhoneCallsRepository } from "@/lib/repositories/demo-phone-calls-repository";
import type { DemoPhoneCall } from "@/lib/types/models";
import { clearFirestore } from "@/tests/support/emulator";

const phoneCalls = createDemoPhoneCallsRepository(getAdminFirestore());
const callSid = `CA${"0".repeat(32)}`;

beforeEach(clearFirestore);

describe("demo phone calls repository", () => {
  it("saves a call by its Twilio SID and reads it back", async () => {
    const answered: DemoPhoneCall = {
      id: callSid,
      codeAttempts: 0,
      silences: 0,
      createdAt: new Date("2026-11-18T10:00:00.000Z"),
    };
    await phoneCalls.save(answered);
    expect(await phoneCalls.findByCallSid(callSid)).toEqual(answered);

    const inCall = {
      ...answered,
      grantId: "grant-1",
      callId: "c".repeat(43),
      codeAttempts: 1,
      finalizedAt: new Date("2026-11-18T10:03:00.000Z"),
    };
    await phoneCalls.save(inCall);
    expect(await phoneCalls.findByCallSid(callSid)).toEqual(inCall);
  });

  it("finds nothing for an unknown call", async () => {
    expect(await phoneCalls.findByCallSid(callSid)).toBeUndefined();
  });
});
