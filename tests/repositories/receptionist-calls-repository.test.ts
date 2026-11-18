import { beforeEach, describe, expect, it } from "vitest";
import { getAdminFirestore } from "@/lib/firebase/admin";
import { createReceptionistCallsRepository } from "@/lib/repositories/receptionist-calls-repository";
import type { ReceptionistCall } from "@/lib/types/models";
import { clearFirestore } from "@/tests/support/emulator";

const calls = createReceptionistCallsRepository(getAdminFirestore());

const buildCall = (
  overrides: Partial<ReceptionistCall> = {},
): ReceptionistCall => ({
  id: "c".repeat(43),
  channel: "browser",
  transcript: [
    {
      role: "receptionist",
      text: "Hi, thanks for calling.",
      at: new Date("2026-11-18T10:00:00.000Z"),
    },
  ],
  turnCount: 0,
  status: "active",
  startedAt: new Date("2026-11-18T10:00:00.000Z"),
  ...overrides,
});

beforeEach(clearFirestore);

describe("receptionist calls repository", () => {
  it("creates a call under the id it was given", async () => {
    const call = buildCall();

    await calls.create(call);

    expect(await calls.findById(call.id)).toEqual(call);
  });

  it("round-trips nested transcript dates and a lead without optional fields", async () => {
    const call = buildCall({
      lead: { name: "Grace", need: "A booking site", kind: "lead" },
      transcript: [
        ...buildCall().transcript,
        {
          role: "caller",
          text: "I need a site.",
          at: new Date("2026-11-18T10:00:05.000Z"),
        },
      ],
    });

    await calls.create(call);
    const stored = await calls.findById(call.id);

    expect(stored?.transcript[1]?.at).toEqual(
      new Date("2026-11-18T10:00:05.000Z"),
    );
    expect(stored?.lead).toEqual({
      name: "Grace",
      need: "A booking site",
      kind: "lead",
    });
  });

  it("returns undefined for an unknown id", async () => {
    expect(await calls.findById("missing")).toBeUndefined();
  });

  it("saves a turn only when no other turn landed first", async () => {
    const call = buildCall();
    await calls.create(call);
    const first = { ...call, turnCount: 1 };
    const racing = { ...call, turnCount: 1, summary: "Racing turn." };

    expect(await calls.saveIfUnchanged(first, call)).toBe(true);
    expect(await calls.saveIfUnchanged(racing, call)).toBe(false);
    expect(await calls.findById(call.id)).toEqual(first);
  });

  it("lists calls newest first", async () => {
    const older = buildCall({
      id: "a".repeat(43),
      startedAt: new Date("2026-11-01T00:00:00.000Z"),
    });
    const newer = buildCall({
      id: "b".repeat(43),
      startedAt: new Date("2026-11-02T00:00:00.000Z"),
    });
    await calls.create(older);
    await calls.create(newer);

    const listed = await calls.listRecent();

    expect(listed.map(({ id }) => id)).toEqual([newer.id, older.id]);
  });
});
