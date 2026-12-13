import { beforeEach, describe, expect, it } from "vitest";
import { getAdminFirestore } from "@/lib/firebase/admin";
import { createDemoChatUsageRepository } from "@/lib/repositories/demo-chat-usage-repository";
import { createDemoGrantsRepository } from "@/lib/repositories/demo-grants-repository";
import { createReceptionistCallsRepository } from "@/lib/repositories/receptionist-calls-repository";
import type { DemoGrant, ReceptionistCall } from "@/lib/types/models";
import { clearFirestore } from "@/tests/support/emulator";

const db = getAdminFirestore();
const usage = createDemoChatUsageRepository(db);
const grants = createDemoGrantsRepository(db);
const calls = createReceptionistCallsRepository(db);

const callId = "c".repeat(43);

const seedGrant = (): Promise<DemoGrant> =>
  grants.create({
    requestId: "request-1",
    channels: ["chat"],
    mode: "account",
    uid: "user-1",
    expiresAt: new Date("2026-11-25T10:00:00.000Z"),
    minutesBudget: 30,
    minutesUsed: 4,
    createdAt: new Date("2026-11-18T10:00:00.000Z"),
  });

const seedCall = (grantId: string | undefined) => {
  const call: ReceptionistCall = {
    id: callId,
    channel: grantId ? "chat" : "browser",
    grantId,
    transcript: [],
    turnCount: 0,
    status: "active",
    startedAt: new Date("2026-11-18T10:00:00.000Z"),
  };
  return calls.create(call);
};

const charge = (grantId: string, minutes: number) =>
  usage.chargeCall({ callId, grantId, billableMinutes: () => minutes });

beforeEach(clearFirestore);

describe("demo chat usage repository", () => {
  it("adds the call's time to the grant's minutes used", async () => {
    const grant = await seedGrant();
    await seedCall(grant.id);

    const charged = await charge(grant.id, 1.5);

    expect(charged?.minutesUsed).toBe(5.5);
    expect((await grants.findById(grant.id))?.minutesUsed).toBe(5.5);
  });

  it("charges only the time since the call's last charge", async () => {
    const grant = await seedGrant();
    await seedCall(grant.id);

    await charge(grant.id, 1);
    await charge(grant.id, 2.5);
    // A stale request that read an earlier time adds nothing.
    const charged = await charge(grant.id, 2);

    expect(charged?.minutesUsed).toBe(6.5);
    expect((await grants.findById(grant.id))?.minutesUsed).toBe(6.5);
  });

  // Both transactions read-lock the same documents, so neither can commit
  // until the emulator times one out (about 2.5s) and the SDK retries it,
  // sometimes into the same deadlock. That can exceed vitest's 5s default on a
  // 2-CPU runner. 30s covers the SDK's five attempts, so a timeout here means
  // the transaction failed, not that it was slow.
  it(
    "never double-charges when requests race",
    { timeout: 30_000 },
    async () => {
      const grant = await seedGrant();
      await seedCall(grant.id);

      await Promise.all([charge(grant.id, 3), charge(grant.id, 3)]);

      expect((await grants.findById(grant.id))?.minutesUsed).toBe(7);
    },
  );

  it("charges nothing for a call under another grant, or no grant", async () => {
    const grant = await seedGrant();
    const other = await seedGrant();
    await seedCall(other.id);

    expect(await charge(grant.id, 2)).toBeUndefined();
    await seedCall(undefined);
    expect(await charge(grant.id, 2)).toBeUndefined();
    expect((await grants.findById(grant.id))?.minutesUsed).toBe(4);
    expect((await grants.findById(other.id))?.minutesUsed).toBe(4);
  });

  it("charges nothing for a missing call or grant", async () => {
    const grant = await seedGrant();

    expect(await charge(grant.id, 2)).toBeUndefined();
    await seedCall("missing-grant");
    expect(await charge("missing-grant", 2)).toBeUndefined();
  });
});
