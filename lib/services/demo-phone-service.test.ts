import { describe, expect, it, vi } from "vitest";
import { phoneDemoScript } from "@/lib/content/demo-phone";
import { isGrantActive } from "@/lib/services/demo-access-service";
import {
  createDemoPhoneService,
  type PhoneVoiceUrl,
} from "@/lib/services/demo-phone-service";
import {
  CallBusyError,
  CallLimitReachedError,
  CallNotActiveError,
  CallRateLimitError,
} from "@/lib/services/receptionist-errors";
import type { RateLimiter } from "@/lib/services/rate-limiter";
import type {
  DemoGrant,
  DemoPhoneCall,
  ReceptionistCall,
} from "@/lib/types/models";
import { buildDemoGrant } from "@/tests/support/demo-access-fixtures";

const now = new Date("2026-11-18T10:00:00.000Z");
const callSid = `CA${"0".repeat(32)}`;
const callId = "c".repeat(43);
const callerKey = "+15550102030";
const code = "123456";
const greeting = "Hi, thanks for calling Studio Artemis.";

const voiceUrl: PhoneVoiceUrl = (step) =>
  `https://studio.example/api/receptionist/twilio/voice?step=${step}`;

const listen = { verb: "gatherSpeech", action: voiceUrl("speech") } as const;
const askForCode = (prompt: string) =>
  ({
    verb: "gatherDigits",
    action: voiceUrl("code"),
    numDigits: 6,
    prompt,
  }) as const;
const sayAndHangUp = (text: string) => [
  { verb: "say", text },
  { verb: "hangup" },
];

const phoneGrant = (overrides: Partial<DemoGrant> = {}) =>
  buildDemoGrant({ channels: ["phone"], phoneCode: code, ...overrides });

const inCall = (overrides: Partial<DemoPhoneCall> = {}): DemoPhoneCall => ({
  id: callSid,
  grantId: "grant-1",
  callId,
  codeAttempts: 0,
  silences: 0,
  createdAt: now,
  ...overrides,
});

type ChargeCall = (charge: {
  callId: string;
  grantId: string;
  billableMinutes: (call: ReceptionistCall) => number;
}) => Promise<DemoGrant | undefined>;

const allowAll: RateLimiter = { tryConsume: async () => true };

const setup = ({
  grant = phoneGrant() as DemoGrant | null,
  session = undefined as DemoPhoneCall | undefined,
  // What the grant looks like when a turn charges it.
  chargedGrant = (stored: DemoGrant) => stored as DemoGrant | undefined,
  codeLimiter = allowAll,
  turnTimeoutMs = 1000,
} = {}) => {
  const sessions = new Map<string, DemoPhoneCall>(
    session ? [[session.id, session]] : [],
  );
  const patch = (id: string, fields: Partial<DemoPhoneCall>) => {
    const stored = sessions.get(id);
    if (!stored) throw new Error(`No phone call ${id}`);
    sessions.set(id, { ...stored, ...fields });
    return stored;
  };
  // Like the repository: field-level writes, and the two hand-offs between
  // the voice webhook and the status callback.
  const phoneCalls = {
    findByCallSid: vi.fn(async (id: string) => sessions.get(id)),
    createIfMissing: vi.fn(async (phoneCall: DemoPhoneCall) => {
      if (!sessions.has(phoneCall.id)) sessions.set(phoneCall.id, phoneCall);
    }),
    updateCounts: vi.fn(
      async (
        id: string,
        counts: Partial<Pick<DemoPhoneCall, "codeAttempts" | "silences">>,
      ) => {
        patch(id, counts);
      },
    ),
    attachCall: vi.fn(
      async (id: string, call: { grantId: string; callId: string }) => {
        const stored = sessions.get(id);
        const hungUp = stored?.hungUpAt !== undefined;
        if (stored?.callId) return { attached: false, hungUp };
        patch(id, call);
        return { attached: true, hungUp };
      },
    ),
    markHungUp: vi.fn(async (id: string, at: Date) => {
      const stored = sessions.get(id);
      if (!stored || stored.hungUpAt) return stored;
      patch(id, { hungUpAt: at });
      return sessions.get(id);
    }),
    markFinalized: vi.fn(async (id: string, at: Date) => {
      patch(id, { finalizedAt: at });
    }),
  };
  // Like the real lookup: only an active grant holding the code resolves.
  const grants = {
    resolveGrantByPhoneCode: vi.fn(async (digits: string) =>
      grant && grant.phoneCode === digits && isGrantActive(grant, now)
        ? grant
        : undefined,
    ),
  };
  const receptionist = {
    startCall: vi.fn(async () => ({ callId, greeting })),
    runTurn: vi.fn(async ({ onText }: { onText: (delta: string) => void }) => {
      onText("We build websites, ");
      onText("web apps and AI assistants.");
      return { callEnded: false };
    }),
    endCall: vi.fn(async () => ({
      summary: "Asked about websites.",
      lead: null,
    })),
  };
  const usage = {
    chargeCall: vi.fn<ChargeCall>(async ({ grantId }) =>
      grant && grant.id === grantId ? chargedGrant(grant) : undefined,
    ),
  };
  const service = createDemoPhoneService({
    grants,
    phoneCalls,
    receptionist,
    usage,
    codeLimiter,
    voiceUrl,
    now: () => now,
    turnTimeoutMs,
  });
  return { service, sessions, phoneCalls, grants, receptionist, usage };
};

describe("answer", () => {
  it("greets the caller and asks for the code", async () => {
    const { service, sessions } = setup();

    expect(await service.answer({ callSid })).toEqual([
      askForCode(phoneDemoScript.welcome),
    ]);
    expect(sessions.get(callSid)).toEqual({
      id: callSid,
      codeAttempts: 0,
      silences: 0,
      createdAt: now,
    });
  });

  it("keeps a call it already knows", async () => {
    const { service, sessions } = setup({
      session: inCall({ codeAttempts: 2 }),
    });

    await service.answer({ callSid });

    expect(sessions.get(callSid)).toEqual(inCall({ codeAttempts: 2 }));
  });
});

describe("enterCode", () => {
  it("starts a phone call under the grant for the right code", async () => {
    const { service, sessions, receptionist } = setup();

    const verbs = await service.enterCode({ callSid, digits: code, callerKey });

    expect(verbs).toEqual([{ verb: "say", text: greeting }, listen]);
    expect(receptionist.startCall).toHaveBeenCalledWith({
      channel: "phone",
      grantId: "grant-1",
      clientKey: callerKey,
    });
    expect(sessions.get(callSid)).toMatchObject({
      grantId: "grant-1",
      callId,
      codeAttempts: 1,
    });
  });

  it("asks again for a wrong or missing code", async () => {
    const { service, sessions, receptionist } = setup();

    expect(
      await service.enterCode({ callSid, digits: "000000", callerKey }),
    ).toEqual([askForCode(phoneDemoScript.wrongCode)]);
    expect(
      await service.enterCode({ callSid, digits: undefined, callerKey }),
    ).toEqual([askForCode(phoneDemoScript.noCode)]);
    expect(sessions.get(callSid)?.codeAttempts).toBe(2);
    expect(receptionist.startCall).not.toHaveBeenCalled();
  });

  it("hangs up politely after three failed attempts", async () => {
    const { service } = setup();

    await service.enterCode({ callSid, digits: "000000", callerKey });
    await service.enterCode({ callSid, digits: "000001", callerKey });

    expect(
      await service.enterCode({ callSid, digits: "000002", callerKey }),
    ).toEqual(sayAndHangUp(phoneDemoScript.tooManyAttempts));
  });

  it.each([
    ["expired", phoneGrant({ expiresAt: now })],
    ["revoked", phoneGrant({ revokedAt: now })],
    ["without the phone demo", phoneGrant({ channels: ["chat"] })],
  ])("refuses the code of a grant that is %s", async (_, grant) => {
    const { service, receptionist } = setup({ grant });

    expect(
      await service.enterCode({ callSid, digits: code, callerKey }),
    ).toEqual([askForCode(phoneDemoScript.wrongCode)]);
    expect(receptionist.startCall).not.toHaveBeenCalled();
  });

  it("ends the call when the grant has no minutes left", async () => {
    const { service, receptionist } = setup({
      grant: phoneGrant({ minutesUsed: 30 }),
    });

    expect(
      await service.enterCode({ callSid, digits: code, callerKey }),
    ).toEqual(sayAndHangUp(phoneDemoScript.minutesSpent));
    expect(receptionist.startCall).not.toHaveBeenCalled();
  });

  it("stops a caller who keeps guessing codes across calls", async () => {
    const { service, grants } = setup({
      codeLimiter: { tryConsume: async () => false },
    });

    expect(
      await service.enterCode({ callSid, digits: code, callerKey }),
    ).toEqual(sayAndHangUp(phoneDemoScript.tooManyCalls));
    expect(grants.resolveGrantByPhoneCode).not.toHaveBeenCalled();
  });

  it("ends the call when the caller starts too many calls", async () => {
    const { service, receptionist } = setup();
    receptionist.startCall.mockRejectedValueOnce(new CallRateLimitError());

    expect(
      await service.enterCode({ callSid, digits: code, callerKey }),
    ).toEqual(sayAndHangUp(phoneDemoScript.tooManyCalls));
  });

  it("closes a call the caller hung up on while it was starting", async () => {
    const { service, sessions, receptionist, usage } = setup();
    await service.answer({ callSid });
    // The status callback runs while the receptionist call is being created.
    receptionist.startCall.mockImplementationOnce(async () => {
      await service.finish({ callSid });
      return { callId, greeting };
    });

    expect(
      await service.enterCode({ callSid, digits: code, callerKey }),
    ).toEqual([{ verb: "hangup" }]);
    expect(receptionist.endCall).toHaveBeenCalledWith({
      callId,
      grantId: "grant-1",
      clientKey: callSid,
    });
    expect(usage.chargeCall).toHaveBeenCalledWith(
      expect.objectContaining({ callId, grantId: "grant-1" }),
    );
    expect(sessions.get(callSid)).toMatchObject({
      callId,
      hungUpAt: now,
      finalizedAt: now,
    });
  });

  it("keeps the first call when two code deliveries overlap", async () => {
    const { service, sessions, receptionist } = setup();
    await service.answer({ callSid });
    const secondCallId = "d".repeat(43);
    // The other delivery attaches its call while this one is starting.
    receptionist.startCall.mockImplementationOnce(async () => {
      await service.enterCode({ callSid, digits: code, callerKey });
      return { callId: secondCallId, greeting };
    });

    expect(
      await service.enterCode({ callSid, digits: code, callerKey }),
    ).toEqual([listen]);
    expect(sessions.get(callSid)?.callId).toBe(callId);
    expect(receptionist.endCall).toHaveBeenCalledWith({
      callId: secondCallId,
      grantId: "grant-1",
      clientKey: callSid,
    });
    expect(receptionist.endCall).not.toHaveBeenCalledWith(
      expect.objectContaining({ callId }),
    );
  });

  it("just listens when the call is already under way", async () => {
    const { service, receptionist } = setup({ session: inCall() });

    expect(
      await service.enterCode({ callSid, digits: code, callerKey }),
    ).toEqual([listen]);
    expect(receptionist.startCall).not.toHaveBeenCalled();
  });
});

describe("converse", () => {
  it("answers what the caller said and listens again", async () => {
    const { service, receptionist, usage } = setup({ session: inCall() });

    const verbs = await service.converse({
      callSid,
      speech: "What do you build?",
      callerKey,
    });

    expect(verbs).toEqual([
      { verb: "say", text: "We build websites, web apps and AI assistants." },
      listen,
    ]);
    expect(receptionist.runTurn).toHaveBeenCalledWith(
      expect.objectContaining({
        callId,
        grantId: "grant-1",
        utterance: "What do you build?",
        clientKey: callerKey,
      }),
    );
    // Before the reply, so a spent budget stops the call, and after it.
    expect(usage.chargeCall).toHaveBeenCalledTimes(2);
    expect(usage.chargeCall).toHaveBeenCalledWith(
      expect.objectContaining({ callId, grantId: "grant-1" }),
    );
  });

  it("hangs up after the receptionist's goodbye", async () => {
    const { service, receptionist } = setup({ session: inCall() });
    receptionist.runTurn.mockImplementationOnce(async ({ onText }) => {
      onText("Thanks for calling. Goodbye!");
      return { callEnded: true };
    });

    expect(
      await service.converse({ callSid, speech: "That's all.", callerKey }),
    ).toEqual(sayAndHangUp("Thanks for calling. Goodbye!"));
  });

  it("asks again after a silence, and hangs up after two in a row", async () => {
    const { service, sessions, receptionist } = setup({ session: inCall() });

    expect(
      await service.converse({ callSid, speech: undefined, callerKey }),
    ).toEqual([{ verb: "say", text: phoneDemoScript.notHeard }, listen]);
    expect(sessions.get(callSid)?.silences).toBe(1);
    expect(
      await service.converse({ callSid, speech: undefined, callerKey }),
    ).toEqual(sayAndHangUp(phoneDemoScript.stillSilent));
    expect(receptionist.runTurn).not.toHaveBeenCalled();
  });

  it("forgets a silence once the caller speaks", async () => {
    const { service, sessions } = setup({ session: inCall({ silences: 1 }) });

    await service.converse({ callSid, speech: "Hello?", callerKey });

    expect(sessions.get(callSid)?.silences).toBe(0);
  });

  it("ends the call at the per-call limit", async () => {
    const { service, receptionist } = setup({ session: inCall() });
    receptionist.runTurn.mockRejectedValueOnce(new CallLimitReachedError());

    expect(
      await service.converse({
        callSid,
        speech: "And another thing",
        callerKey,
      }),
    ).toEqual(sayAndHangUp(phoneDemoScript.timeLimit));
  });

  it("ends the call when the budget runs out mid-call", async () => {
    const { service, receptionist } = setup({
      session: inCall(),
      chargedGrant: (grant) => ({ ...grant, minutesUsed: grant.minutesBudget }),
    });

    expect(
      await service.converse({ callSid, speech: "Tell me more", callerKey }),
    ).toEqual(sayAndHangUp(phoneDemoScript.minutesSpent));
    expect(receptionist.runTurn).not.toHaveBeenCalled();
  });

  it.each([
    ["revoked", (grant: DemoGrant) => ({ ...grant, revokedAt: now })],
    ["expired", (grant: DemoGrant) => ({ ...grant, expiresAt: now })],
    ["gone", () => undefined],
  ])("ends the call when the grant is %s mid-call", async (_, chargedGrant) => {
    const { service, receptionist } = setup({
      session: inCall(),
      chargedGrant,
    });

    expect(
      await service.converse({ callSid, speech: "Tell me more", callerKey }),
    ).toEqual(sayAndHangUp(phoneDemoScript.accessEnded));
    expect(receptionist.runTurn).not.toHaveBeenCalled();
  });

  it("asks again rather than miss Twilio's deadline on a slow turn", async () => {
    const { service, receptionist, usage } = setup({
      session: inCall(),
      turnTimeoutMs: 5,
    });
    receptionist.runTurn.mockImplementationOnce(() => new Promise(() => {}));

    expect(
      await service.converse({ callSid, speech: "Tell me more", callerKey }),
    ).toEqual([{ verb: "say", text: phoneDemoScript.tooSlow }, listen]);
    // Only the charge before the turn; the turn never finished.
    expect(usage.chargeCall).toHaveBeenCalledTimes(1);
  });

  it("swallows a slow turn that fails after the caller was asked again", async () => {
    const { service, receptionist } = setup({
      session: inCall(),
      turnTimeoutMs: 5,
    });
    let failLate: (error: Error) => void = () => {};
    receptionist.runTurn.mockImplementationOnce(
      () =>
        new Promise((_, reject) => {
          failLate = reject;
        }),
    );

    await service.converse({ callSid, speech: "Tell me more", callerKey });
    failLate(new Error("The model gave up"));
    // An unhandled rejection would fail the run.
    await new Promise((resolve) => setTimeout(resolve, 0));
  });

  it("asks the caller to repeat when two turns race", async () => {
    const { service, receptionist } = setup({ session: inCall() });
    receptionist.runTurn.mockRejectedValueOnce(new CallBusyError());

    expect(
      await service.converse({ callSid, speech: "Hello", callerKey }),
    ).toEqual([{ verb: "say", text: phoneDemoScript.notHeard }, listen]);
  });

  it("hangs up when the call has already ended", async () => {
    const { service, receptionist } = setup({ session: inCall() });
    receptionist.runTurn.mockRejectedValueOnce(new CallNotActiveError());

    expect(
      await service.converse({ callSid, speech: "Hello", callerKey }),
    ).toEqual([{ verb: "hangup" }]);
  });

  it("asks for the code when no call is under way", async () => {
    const { service, receptionist } = setup({
      session: inCall({ callId: undefined, grantId: undefined }),
    });

    expect(
      await service.converse({ callSid, speech: "Hello", callerKey }),
    ).toEqual([askForCode(phoneDemoScript.welcome)]);
    expect(receptionist.runTurn).not.toHaveBeenCalled();
  });
});

describe("finish", () => {
  it("summarizes the call and charges its time", async () => {
    const { service, sessions, receptionist, usage } = setup({
      session: inCall(),
    });

    await service.finish({ callSid });

    expect(receptionist.endCall).toHaveBeenCalledWith({
      callId,
      grantId: "grant-1",
      clientKey: callSid,
    });
    expect(usage.chargeCall).toHaveBeenCalledWith(
      expect.objectContaining({ callId, grantId: "grant-1" }),
    );
    expect(sessions.get(callSid)?.finalizedAt).toEqual(now);
  });

  it("does nothing more when Twilio retries the callback", async () => {
    const { service, receptionist, usage } = setup({ session: inCall() });

    await service.finish({ callSid });
    await service.finish({ callSid });

    expect(receptionist.endCall).toHaveBeenCalledTimes(1);
    expect(usage.chargeCall).toHaveBeenCalledTimes(1);
  });

  it("charges nothing for a call that never got past the code", async () => {
    const { service, sessions, receptionist, usage } = setup({
      session: inCall({ callId: undefined, grantId: undefined }),
    });

    await service.finish({ callSid });

    expect(receptionist.endCall).not.toHaveBeenCalled();
    expect(usage.chargeCall).not.toHaveBeenCalled();
    expect(sessions.get(callSid)?.finalizedAt).toEqual(now);
  });

  it("ignores a call it never answered", async () => {
    const { service, phoneCalls, receptionist } = setup();

    await service.finish({ callSid });

    expect(phoneCalls.markFinalized).not.toHaveBeenCalled();
    expect(receptionist.endCall).not.toHaveBeenCalled();
  });

  it("keeps the record of a hang-up when a silence lands after it", async () => {
    const { service, sessions } = setup({ session: inCall() });

    await service.finish({ callSid });
    await service.converse({ callSid, speech: undefined, callerKey });

    expect(sessions.get(callSid)).toMatchObject({
      hungUpAt: now,
      finalizedAt: now,
      silences: 1,
    });
  });
});
