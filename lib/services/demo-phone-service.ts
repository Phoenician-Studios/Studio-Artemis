import "server-only";
import { isAnthropicConfigured } from "@/lib/anthropic/client";
import { absoluteUrl } from "@/lib/absolute-url";
import { phoneDemoScript } from "@/lib/content/demo-phone";
import { getAdminFirestore } from "@/lib/firebase/admin";
import { hasDemoMinutesLeft } from "@/lib/receptionist/demo-minutes";
import {
  createDemoChatUsageRepository,
  type DemoChatUsageRepository,
} from "@/lib/repositories/demo-chat-usage-repository";
import {
  createDemoPhoneCallsRepository,
  type DemoPhoneCallsRepository,
} from "@/lib/repositories/demo-phone-calls-repository";
import { createRateLimitsRepository } from "@/lib/repositories/rate-limits-repository";
import { twilioVoiceHref } from "@/lib/routes";
import {
  getDemoAccessService,
  isGrantActive,
  type DemoAccessService,
} from "@/lib/services/demo-access-service";
import { billableMinutes } from "@/lib/services/demo-usage";
import {
  createRateLimiter,
  type RateLimiter,
} from "@/lib/services/rate-limiter";
import {
  CallBusyError,
  CallLimitReachedError,
  CallNotActiveError,
  CallRateLimitError,
} from "@/lib/services/receptionist-errors";
import {
  getReceptionistService,
  type ReceptionistService,
} from "@/lib/services/receptionist-service";
import { getDemoPhoneNumber } from "@/lib/twilio/config";
import { sayAndHangUp, type TwimlVerb } from "@/lib/twilio/twiml";
import type { DemoGrant, DemoPhoneCall } from "@/lib/types/models";
import type { phoneVoiceSteps } from "@/lib/validation/demo-phone";

export type PhoneVoiceStep = (typeof phoneVoiceSteps)[number];

// The absolute URL Twilio posts each step to. It must be the public URL, since
// Twilio signs the URL it was given.
export type PhoneVoiceUrl = (step: PhoneVoiceStep) => string;

type DemoPhoneServiceDependencies = {
  grants: Pick<DemoAccessService, "resolveGrantByPhoneCode">;
  phoneCalls: Pick<
    DemoPhoneCallsRepository,
    | "findByCallSid"
    | "createIfMissing"
    | "updateCounts"
    | "attachCall"
    | "markHungUp"
    | "markFinalized"
  >;
  receptionist: Pick<ReceptionistService, "startCall" | "runTurn" | "endCall">;
  usage: Pick<DemoChatUsageRepository, "chargeCall">;
  // Keyed by the caller's number, so one caller can't guess codes for long.
  codeLimiter: RateLimiter;
  voiceUrl: PhoneVoiceUrl;
  now: () => Date;
  // How long a turn may take before the caller is asked to repeat.
  turnTimeoutMs?: number;
};

type CallRef = { callSid: string };

// Who is calling, for rate limits only: the caller's number, held in memory
// and never stored or logged.
type CallerRef = CallRef & { callerKey: string };

type EnterCode = CallerRef & { digits: string | undefined };

type Converse = CallerRef & { speech: string | undefined };

const maxCodeAttempts = 3;
const maxSilences = 2;

// Twilio drops a call whose webhook takes over 15 seconds to answer; this
// leaves room for the charges and reads around the turn.
// https://www.twilio.com/docs/usage/webhooks/webhooks-connection-overrides
const defaultTurnTimeoutMs = 10_000;

class TurnTimeoutError extends Error {
  constructor() {
    super("The receptionist took too long to answer.");
    this.name = "TurnTimeoutError";
  }
}

// Settles with `work`, or rejects once `ms` pass. The work isn't cancelled,
// so its later outcome is swallowed here rather than left unhandled.
const withTimeout = <Result>(work: Promise<Result>, ms: number) => {
  let timer: ReturnType<typeof setTimeout> | undefined;
  const timeout = new Promise<never>((_, reject) => {
    timer = setTimeout(() => reject(new TurnTimeoutError()), ms);
  });
  work.catch(() => {});
  return Promise.race([work, timeout]).finally(() => clearTimeout(timer));
};
const phoneCodeLength = 6;

const hasPhone = (grant: DemoGrant | undefined): grant is DemoGrant =>
  grant?.channels.includes("phone") ?? false;

/**
 * The gated phone demo, one Twilio webhook at a time. A caller keys in the
 * code from their demo hub, then talks to the receptionist: each utterance
 * Twilio recognizes runs one turn, and the reply is spoken back. State is
 * keyed by Twilio's call SID; the caller never sends anything but digits and
 * speech.
 */
export const createDemoPhoneService = ({
  grants,
  phoneCalls,
  receptionist,
  usage,
  codeLimiter,
  voiceUrl,
  now,
  turnTimeoutMs = defaultTurnTimeoutMs,
}: DemoPhoneServiceDependencies) => {
  const askForCode = (prompt: string): TwimlVerb[] => [
    {
      verb: "gatherDigits",
      action: voiceUrl("code"),
      numDigits: phoneCodeLength,
      prompt,
    },
  ];

  const listen = (): TwimlVerb => ({
    verb: "gatherSpeech",
    action: voiceUrl("speech"),
  });

  const newPhoneCall = (callSid: string): DemoPhoneCall => ({
    id: callSid,
    codeAttempts: 0,
    silences: 0,
    createdAt: now(),
  });

  const findOrCreate = async (callSid: string): Promise<DemoPhoneCall> => {
    const stored = await phoneCalls.findByCallSid(callSid);
    if (stored) return stored;
    const created = newPhoneCall(callSid);
    await phoneCalls.createIfMissing(created);
    return created;
  };

  const answer = async ({ callSid }: CallRef): Promise<TwimlVerb[]> => {
    await phoneCalls.createIfMissing(newPhoneCall(callSid));
    return askForCode(phoneDemoScript.welcome);
  };

  // Adds the call's time so far to its grant and reads the grant back, so
  // every turn sees whether the demo is still on and has minutes left.
  const charge = (callId: string, grantId: string) =>
    usage.chargeCall({
      callId,
      grantId,
      billableMinutes: billableMinutes(now()),
    });

  // Ending and charging are both idempotent, so the code step and the status
  // callback may both close a call that raced a hang-up.
  const closeCall = async (
    callId: string,
    grantId: string,
    callSid: string,
  ) => {
    await receptionist.endCall({ callId, grantId, clientKey: callSid });
    await charge(callId, grantId);
  };

  // Expired, revoked and phone-less grants answer like a wrong code, so a
  // guess learns nothing about other people's codes.
  const resolvePhoneGrant = async (digits: string | undefined) => {
    if (digits === undefined) return undefined;
    const grant = await grants.resolveGrantByPhoneCode(digits);
    return hasPhone(grant) ? grant : undefined;
  };

  const refuseCode = (
    phoneCall: DemoPhoneCall,
    digits: string | undefined,
  ): TwimlVerb[] => {
    if (phoneCall.codeAttempts >= maxCodeAttempts) {
      return sayAndHangUp(phoneDemoScript.tooManyAttempts);
    }
    return askForCode(
      digits === undefined ? phoneDemoScript.noCode : phoneDemoScript.wrongCode,
    );
  };

  const startPhoneCall = async (
    phoneCall: DemoPhoneCall,
    grant: DemoGrant,
    callerKey: string,
  ): Promise<TwimlVerb[]> => {
    if (!hasDemoMinutesLeft(grant)) {
      return sayAndHangUp(phoneDemoScript.minutesSpent);
    }
    try {
      const { callId, greeting } = await receptionist.startCall({
        channel: "phone",
        grantId: grant.id,
        clientKey: callerKey,
      });
      const { attached, hungUp } = await phoneCalls.attachCall(phoneCall.id, {
        grantId: grant.id,
        callId,
      });
      // Either an overlapping delivery attached its call first, or the status
      // callback already ran without a call to end: this one is closed here.
      if (!attached || hungUp) {
        await closeCall(callId, grant.id, phoneCall.id);
      }
      if (hungUp) return [{ verb: "hangup" }];
      if (!attached) return [listen()];
      return [{ verb: "say", text: greeting }, listen()];
    } catch (error) {
      if (error instanceof CallRateLimitError) {
        return sayAndHangUp(phoneDemoScript.tooManyCalls);
      }
      throw error;
    }
  };

  const enterCode = async ({
    callSid,
    digits,
    callerKey,
  }: EnterCode): Promise<TwimlVerb[]> => {
    const stored = await findOrCreate(callSid);
    if (stored.callId) return [listen()];
    if (!(await codeLimiter.tryConsume(callerKey))) {
      return sayAndHangUp(phoneDemoScript.tooManyCalls);
    }

    const phoneCall = { ...stored, codeAttempts: stored.codeAttempts + 1 };
    await phoneCalls.updateCounts(callSid, {
      codeAttempts: phoneCall.codeAttempts,
    });
    const grant = await resolvePhoneGrant(digits);
    return grant
      ? startPhoneCall(phoneCall, grant, callerKey)
      : refuseCode(phoneCall, digits);
  };

  const checkBeforeTurn = async (
    callId: string,
    grantId: string,
  ): Promise<TwimlVerb[] | undefined> => {
    const grant = await charge(callId, grantId);
    if (!hasPhone(grant) || !isGrantActive(grant, now())) {
      return sayAndHangUp(phoneDemoScript.accessEnded);
    }
    if (!hasDemoMinutesLeft(grant)) {
      return sayAndHangUp(phoneDemoScript.minutesSpent);
    }
    return undefined;
  };

  const hearNothing = async (
    phoneCall: DemoPhoneCall,
  ): Promise<TwimlVerb[]> => {
    const silences = phoneCall.silences + 1;
    if (silences >= maxSilences) {
      return sayAndHangUp(phoneDemoScript.stillSilent);
    }
    await phoneCalls.updateCounts(phoneCall.id, { silences });
    return [{ verb: "say", text: phoneDemoScript.notHeard }, listen()];
  };

  // The expected ways a turn can fail, each told to the caller.
  const turnFailure = (error: unknown): TwimlVerb[] => {
    if (error instanceof CallLimitReachedError) {
      return sayAndHangUp(phoneDemoScript.timeLimit);
    }
    if (error instanceof CallRateLimitError) {
      return sayAndHangUp(phoneDemoScript.tooManyCalls);
    }
    if (error instanceof CallBusyError) {
      return [{ verb: "say", text: phoneDemoScript.notHeard }, listen()];
    }
    if (error instanceof CallNotActiveError) return [{ verb: "hangup" }];
    // A turn that finishes late is still saved, but the caller never hears
    // it; asking again keeps the call alive.
    if (error instanceof TurnTimeoutError) {
      return [{ verb: "say", text: phoneDemoScript.tooSlow }, listen()];
    }
    throw error;
  };

  // TwiML can't stream, so the whole reply is collected and spoken at once.
  const runTurn = async (
    callId: string,
    grantId: string,
    utterance: string,
    callerKey: string,
  ): Promise<TwimlVerb[]> => {
    let reply = "";
    try {
      const { callEnded } = await withTimeout(
        receptionist.runTurn({
          callId,
          grantId,
          utterance,
          clientKey: callerKey,
          onText: (delta) => {
            reply += delta;
          },
        }),
        turnTimeoutMs,
      );
      await charge(callId, grantId);
      const said: TwimlVerb = { verb: "say", text: reply };
      return callEnded ? [said, { verb: "hangup" }] : [said, listen()];
    } catch (error) {
      return turnFailure(error);
    }
  };

  const converse = async ({
    callSid,
    speech,
    callerKey,
  }: Converse): Promise<TwimlVerb[]> => {
    const phoneCall = await findOrCreate(callSid);
    const { callId, grantId } = phoneCall;
    if (!callId || !grantId) return askForCode(phoneDemoScript.welcome);
    if (speech === undefined) return hearNothing(phoneCall);
    if (phoneCall.silences > 0) {
      await phoneCalls.updateCounts(callSid, { silences: 0 });
    }

    const stop = await checkBeforeTurn(callId, grantId);
    return stop ?? runTurn(callId, grantId, speech, callerKey);
  };

  // Called once Twilio reports the call over. The hang-up is recorded first,
  // in the same transaction that reads the call, so a call the code step
  // attaches afterwards is closed there instead. A retried callback before
  // `finalizedAt` lands closes the call again, which changes nothing.
  const finish = async ({ callSid }: CallRef): Promise<void> => {
    const phoneCall = await phoneCalls.markHungUp(callSid, now());
    if (!phoneCall || phoneCall.finalizedAt) return;

    const { callId, grantId } = phoneCall;
    if (callId && grantId) await closeCall(callId, grantId, callSid);
    await phoneCalls.markFinalized(callSid, now());
  };

  return { answer, enterCode, converse, finish };
};

export type DemoPhoneService = ReturnType<typeof createDemoPhoneService>;

// The phone demo needs the number, Twilio's token and the receptionist's
// model; until then the hub shows "coming soon".
export const getAvailableDemoPhoneNumber = (): string | undefined =>
  isAnthropicConfigured() ? getDemoPhoneNumber() : undefined;

const hour = 60 * 60 * 1000;

let demoPhoneService: DemoPhoneService | undefined;

// Throws AnthropicNotConfiguredError while ANTHROPIC_API_KEY is unset.
export const getDemoPhoneService = (): DemoPhoneService => {
  if (demoPhoneService) return demoPhoneService;
  const db = getAdminFirestore();
  demoPhoneService = createDemoPhoneService({
    grants: getDemoAccessService(),
    phoneCalls: createDemoPhoneCallsRepository(db),
    receptionist: getReceptionistService(),
    usage: createDemoChatUsageRepository(db),
    codeLimiter: createRateLimiter({
      rateLimits: createRateLimitsRepository(db),
      name: "phone-code",
      limit: 15,
      windowMs: hour,
    }),
    voiceUrl: (step) => absoluteUrl(twilioVoiceHref(step)),
    now: () => new Date(),
  });
  return demoPhoneService;
};
