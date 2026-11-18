import { beforeEach, describe, expect, it } from "vitest";
import { getAdminFirestore } from "@/lib/firebase/admin";
import { createDemoPhoneCallsRepository } from "@/lib/repositories/demo-phone-calls-repository";
import type { DemoPhoneCall } from "@/lib/types/models";
import { clearFirestore } from "@/tests/support/emulator";

const phoneCalls = createDemoPhoneCallsRepository(getAdminFirestore());
const callSid = `CA${"0".repeat(32)}`;
const callId = "c".repeat(43);
const answeredAt = new Date("2026-11-18T10:00:00.000Z");
const hungUpAt = new Date("2026-11-18T10:03:00.000Z");

const answered: DemoPhoneCall = {
  id: callSid,
  codeAttempts: 0,
  silences: 0,
  createdAt: answeredAt,
};

beforeEach(clearFirestore);

describe("demo phone calls repository", () => {
  it("saves a call by its Twilio SID once, keeping what it already holds", async () => {
    await phoneCalls.createIfMissing(answered);
    await phoneCalls.updateCounts(callSid, { codeAttempts: 2 });
    await phoneCalls.createIfMissing(answered);

    expect(await phoneCalls.findByCallSid(callSid)).toEqual({
      ...answered,
      codeAttempts: 2,
    });
  });

  it("finds nothing for an unknown call", async () => {
    expect(await phoneCalls.findByCallSid(callSid)).toBeUndefined();
  });

  it("attaches the receptionist call while the caller is on the line", async () => {
    await phoneCalls.createIfMissing(answered);

    expect(
      await phoneCalls.attachCall(callSid, { grantId: "grant-1", callId }),
    ).toEqual({ attached: true, hungUp: false });
    expect(await phoneCalls.findByCallSid(callSid)).toMatchObject({
      grantId: "grant-1",
      callId,
    });
  });

  it("tells the code step when the caller hung up first", async () => {
    await phoneCalls.createIfMissing(answered);
    expect(await phoneCalls.markHungUp(callSid, hungUpAt)).toEqual({
      ...answered,
      hungUpAt,
    });

    expect(
      await phoneCalls.attachCall(callSid, { grantId: "grant-1", callId }),
    ).toEqual({ attached: true, hungUp: true });
  });

  it("keeps the first call when a second one tries to attach", async () => {
    await phoneCalls.createIfMissing(answered);
    await phoneCalls.attachCall(callSid, { grantId: "grant-1", callId });

    expect(
      await phoneCalls.attachCall(callSid, {
        grantId: "grant-1",
        callId: "d".repeat(43),
      }),
    ).toEqual({ attached: false, hungUp: false });
    expect((await phoneCalls.findByCallSid(callSid))?.callId).toBe(callId);
  });

  it("records the hang-up once and answers the call as it stands", async () => {
    await phoneCalls.createIfMissing(answered);
    await phoneCalls.attachCall(callSid, { grantId: "grant-1", callId });

    const first = await phoneCalls.markHungUp(callSid, hungUpAt);
    const retried = await phoneCalls.markHungUp(callSid, new Date());

    expect(first).toMatchObject({ callId, hungUpAt });
    expect(retried?.hungUpAt).toEqual(hungUpAt);
  });

  it("never loses the hang-up or finalization to a later count update", async () => {
    await phoneCalls.createIfMissing(answered);
    await phoneCalls.markHungUp(callSid, hungUpAt);
    await phoneCalls.markFinalized(callSid, hungUpAt);
    await phoneCalls.updateCounts(callSid, { silences: 1 });

    expect(await phoneCalls.findByCallSid(callSid)).toEqual({
      ...answered,
      silences: 1,
      hungUpAt,
      finalizedAt: hungUpAt,
    });
  });

  it("answers nothing when an unknown call hangs up", async () => {
    expect(await phoneCalls.markHungUp(callSid, hungUpAt)).toBeUndefined();
  });
});
