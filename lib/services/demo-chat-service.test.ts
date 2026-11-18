import { describe, expect, it, vi } from "vitest";
import {
  DemoChatAccessError,
  DemoMinutesSpentError,
} from "@/lib/services/demo-access-errors";
import {
  billableMinutes,
  createDemoChatService,
  type DemoCredential,
} from "@/lib/services/demo-chat-service";
import { CallNotFoundError } from "@/lib/services/receptionist-errors";
import type { DemoGrant, ReceptionistCall } from "@/lib/types/models";
import { buildDemoGrant } from "@/tests/support/demo-access-fixtures";

const now = new Date("2026-11-18T10:00:00.000Z");
const callId = "c".repeat(43);
const account: DemoCredential = { kind: "account", uid: "grace-uid" };
const link: DemoCredential = { kind: "link", token: "t".repeat(43) };

type ChargeCall = (charge: {
  callId: string;
  grantId: string;
  billableMinutes: (call: ReceptionistCall) => number;
}) => Promise<DemoGrant | undefined>;

const setup = ({
  accountGrant = buildDemoGrant() as DemoGrant | null,
  // Older active grants on the account, after the newest one.
  olderAccountGrants = [] as DemoGrant[],
  // The grant the chat call was started under; null for a missing call.
  callGrantId = "grant-1" as string | null,
  linkGrant = buildDemoGrant({
    id: "link-grant",
    mode: "link",
    uid: undefined,
    tokenHash: "a".repeat(64),
  }) as DemoGrant | null,
  chargedGrant = (grant: DemoGrant) => grant as DemoGrant | undefined,
} = {}) => {
  const grants = {
    resolveGrantForUser: vi.fn(async () => accountGrant ?? undefined),
    listActiveGrantsForUser: vi.fn(async () => [
      ...(accountGrant ? [accountGrant] : []),
      ...olderAccountGrants,
    ]),
    resolveGrantByToken: vi.fn(async () => linkGrant ?? undefined),
  };
  const calls = {
    findById: vi.fn(
      async (id: string): Promise<ReceptionistCall | undefined> =>
        callGrantId === null
          ? undefined
          : {
              id,
              channel: "chat",
              grantId: callGrantId,
              transcript: [],
              turnCount: 0,
              status: "active",
              startedAt: now,
            },
    ),
  };
  const receptionist = {
    startCall: vi.fn(async () => ({ callId, greeting: "Hi there." })),
    runTurn: vi.fn(async () => ({ callEnded: false })),
    endCall: vi.fn(async () => ({
      summary: "Asked about websites.",
      lead: null,
    })),
  };
  const usage = {
    chargeCall: vi.fn<ChargeCall>(async ({ grantId }) => {
      const grant = [linkGrant, accountGrant, ...olderAccountGrants].find(
        (candidate) => candidate?.id === grantId,
      );
      return grant ? chargedGrant(grant) : undefined;
    }),
  };
  const service = createDemoChatService({
    grants,
    calls,
    receptionist,
    usage,
    now: () => now,
  });
  return { grants, receptionist, usage, service };
};

const turn = (credential: DemoCredential = account) => ({
  credential,
  callId,
  utterance: "What do you build?",
  clientKey: "1.2.3.4",
  onText: () => undefined,
});

describe("startChat", () => {
  it("opens a chat call under the signed-in user's grant", async () => {
    const { grants, receptionist, service } = setup();

    const started = await service.startChat({
      credential: account,
      clientKey: "1.2.3.4",
    });

    expect(started).toEqual({ callId, greeting: "Hi there." });
    expect(grants.resolveGrantForUser).toHaveBeenCalledWith("grace-uid");
    expect(receptionist.startCall).toHaveBeenCalledWith({
      channel: "chat",
      grantId: "grant-1",
      clientKey: "1.2.3.4",
    });
  });

  it("opens a chat call under the link token's grant", async () => {
    const { grants, receptionist, service } = setup();

    await service.startChat({ credential: link, clientKey: "1.2.3.4" });

    expect(grants.resolveGrantByToken).toHaveBeenCalledWith("t".repeat(43));
    expect(receptionist.startCall).toHaveBeenCalledWith(
      expect.objectContaining({ grantId: "link-grant" }),
    );
  });

  // The demo access service only resolves active grants, so an expired or
  // revoked one comes back as no grant at all.
  it("refuses without an active grant", async () => {
    const { receptionist, service } = setup({
      accountGrant: null,
      linkGrant: null,
    });

    await expect(
      service.startChat({ credential: account, clientKey: "1.2.3.4" }),
    ).rejects.toThrow(DemoChatAccessError);
    await expect(
      service.startChat({ credential: link, clientKey: "1.2.3.4" }),
    ).rejects.toThrow(DemoChatAccessError);
    expect(receptionist.startCall).not.toHaveBeenCalled();
  });

  it("refuses a grant without the chat channel", async () => {
    const { receptionist, service } = setup({
      accountGrant: buildDemoGrant({ channels: ["phone"] }),
    });

    await expect(
      service.startChat({ credential: account, clientKey: "1.2.3.4" }),
    ).rejects.toThrow(DemoChatAccessError);
    expect(receptionist.startCall).not.toHaveBeenCalled();
  });

  it("refuses once the minutes budget is spent", async () => {
    const { receptionist, service } = setup({
      accountGrant: buildDemoGrant({ minutesBudget: 30, minutesUsed: 30 }),
    });

    await expect(
      service.startChat({ credential: account, clientKey: "1.2.3.4" }),
    ).rejects.toThrow(DemoMinutesSpentError);
    expect(receptionist.startCall).not.toHaveBeenCalled();
  });
});

describe("runChatTurn", () => {
  it("charges the time so far, runs the turn, then charges its reply", async () => {
    const { receptionist, usage, service } = setup();

    const outcome = await service.runChatTurn(turn());

    expect(outcome).toEqual({ callEnded: false });
    expect(receptionist.runTurn).toHaveBeenCalledWith(
      expect.objectContaining({
        callId,
        grantId: "grant-1",
        utterance: "What do you build?",
      }),
    );
    expect(usage.chargeCall).toHaveBeenCalledTimes(2);
    expect(usage.chargeCall).toHaveBeenCalledWith(
      expect.objectContaining({ callId, grantId: "grant-1" }),
    );
  });

  it("refuses the turn when the time so far spends the budget", async () => {
    const { receptionist, service } = setup({
      chargedGrant: (grant) => ({ ...grant, minutesUsed: grant.minutesBudget }),
    });

    await expect(service.runChatTurn(turn())).rejects.toThrow(
      DemoMinutesSpentError,
    );
    expect(receptionist.runTurn).not.toHaveBeenCalled();
  });

  it("refuses a call that doesn't belong to the grant", async () => {
    const { receptionist, service } = setup({ chargedGrant: () => undefined });

    await expect(service.runChatTurn(turn())).rejects.toThrow(
      CallNotFoundError,
    );
    expect(receptionist.runTurn).not.toHaveBeenCalled();
  });

  it("refuses a revoked or expired grant before charging anything", async () => {
    const { usage, receptionist, service } = setup({ linkGrant: null });

    await expect(service.runChatTurn(turn(link))).rejects.toThrow(
      DemoChatAccessError,
    );
    expect(usage.chargeCall).not.toHaveBeenCalled();
    expect(receptionist.runTurn).not.toHaveBeenCalled();
  });

  it("keeps an open chat on its own grant after a newer one is unlocked", async () => {
    const { receptionist, usage, service } = setup({
      accountGrant: buildDemoGrant({ id: "grant-2" }),
      olderAccountGrants: [buildDemoGrant({ id: "grant-1" })],
    });

    await service.runChatTurn(turn());
    await service.endChat({ credential: account, callId, clientKey: "1" });

    expect(receptionist.runTurn).toHaveBeenCalledWith(
      expect.objectContaining({ grantId: "grant-1" }),
    );
    expect(receptionist.endCall).toHaveBeenCalledWith(
      expect.objectContaining({ grantId: "grant-1" }),
    );
    expect(usage.chargeCall).toHaveBeenCalledWith(
      expect.objectContaining({ grantId: "grant-1" }),
    );
  });

  it("refuses a chat whose own grant was revoked, even with another grant active", async () => {
    const { receptionist, service } = setup({
      accountGrant: buildDemoGrant({ id: "grant-2" }),
    });

    await expect(service.runChatTurn(turn())).rejects.toThrow(
      DemoChatAccessError,
    );
    expect(receptionist.runTurn).not.toHaveBeenCalled();
  });

  it("refuses a chat whose grant no longer includes chat", async () => {
    const { receptionist, service } = setup({
      accountGrant: buildDemoGrant({ channels: ["phone"] }),
    });

    await expect(service.runChatTurn(turn())).rejects.toThrow(
      DemoChatAccessError,
    );
    expect(receptionist.runTurn).not.toHaveBeenCalled();
  });

  it("refuses an unknown call", async () => {
    const { receptionist, service } = setup({ callGrantId: null });

    await expect(service.runChatTurn(turn())).rejects.toThrow(
      CallNotFoundError,
    );
    expect(receptionist.runTurn).not.toHaveBeenCalled();
  });

  it("refuses another user's chat, which runs under their own grant", async () => {
    const { receptionist, service } = setup({
      accountGrant: buildDemoGrant({ id: "grant-other", uid: "other-uid" }),
      chargedGrant: () => undefined,
    });

    await expect(service.runChatTurn(turn())).rejects.toThrow(
      DemoChatAccessError,
    );
    expect(receptionist.runTurn).not.toHaveBeenCalled();
  });
});

describe("endChat", () => {
  it("ends the chat and charges its time", async () => {
    const { receptionist, usage, service } = setup({
      callGrantId: "link-grant",
    });

    const ended = await service.endChat({
      credential: link,
      callId,
      clientKey: "1.2.3.4",
    });

    expect(ended).toEqual({ summary: "Asked about websites.", lead: null });
    expect(receptionist.endCall).toHaveBeenCalledWith({
      callId,
      grantId: "link-grant",
      clientKey: "1.2.3.4",
    });
    expect(usage.chargeCall).toHaveBeenCalledWith(
      expect.objectContaining({ callId, grantId: "link-grant" }),
    );
  });

  // The chat that spends the last minute still gets its summary.
  it("ends a chat after the budget is spent", async () => {
    const { receptionist, service } = setup({
      accountGrant: buildDemoGrant({ minutesUsed: 30 }),
    });

    await service.endChat({ credential: account, callId, clientKey: "1" });

    expect(receptionist.endCall).toHaveBeenCalled();
  });

  it("refuses without an active chat grant", async () => {
    const { receptionist, service } = setup({ accountGrant: null });

    await expect(
      service.endChat({ credential: account, callId, clientKey: "1" }),
    ).rejects.toThrow(DemoChatAccessError);
    expect(receptionist.endCall).not.toHaveBeenCalled();
  });
});

describe("billableMinutes", () => {
  const call = (
    overrides: Partial<ReceptionistCall> = {},
  ): ReceptionistCall => ({
    id: callId,
    channel: "chat",
    grantId: "grant-1",
    transcript: [],
    turnCount: 0,
    status: "active",
    startedAt: new Date("2026-11-18T10:00:00.000Z"),
    ...overrides,
  });

  it("counts from the start of the chat to now", () => {
    expect(billableMinutes(new Date("2026-11-18T10:01:30.000Z"))(call())).toBe(
      1.5,
    );
  });

  it("stops counting when the chat ended", () => {
    expect(
      billableMinutes(new Date("2026-11-18T10:04:00.000Z"))(
        call({ endedAt: new Date("2026-11-18T10:02:00.000Z") }),
      ),
    ).toBe(2);
  });

  it("never counts more than the longest call", () => {
    expect(billableMinutes(new Date("2026-11-18T11:00:00.000Z"))(call())).toBe(
      5,
    );
  });

  it("never counts a negative time", () => {
    expect(billableMinutes(new Date("2026-11-18T09:59:00.000Z"))(call())).toBe(
      0,
    );
  });
});
