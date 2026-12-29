import "server-only";
import { randomBytes } from "node:crypto";
import type {
  BetaContentBlock,
  BetaMessageParam,
  BetaToolResultBlockParam,
  BetaToolUseBlock,
} from "@anthropic-ai/sdk/resources/beta/messages/messages";
import { isAnthropicConfigured } from "@/lib/anthropic/client";
import {
  getConversationModel,
  isModelError,
  type ConversationModel,
} from "@/lib/anthropic/conversation-model";
import { clientEnv } from "@/lib/env";
import { getAdminFirestore } from "@/lib/firebase/admin";
import {
  buildReceptionistSystemPrompt,
  buildSummaryPrompt,
  receptionistGreeting,
} from "@/lib/receptionist/knowledge";
import { truncateText } from "@/lib/receptionist/sentences";
import {
  parseToolCall,
  InvalidToolCallError,
  receptionistTools,
  type ReceptionistToolCall,
} from "@/lib/receptionist/tools";
import { createRateLimitsRepository } from "@/lib/repositories/rate-limits-repository";
import {
  createReceptionistCallsRepository,
  type ReceptionistCallsRepository,
} from "@/lib/repositories/receptionist-calls-repository";
import { getDemoAccessService } from "@/lib/services/demo-access-service";
import {
  createRateLimiter,
  type RateLimiter,
} from "@/lib/services/rate-limiter";
import {
  CallBusyError,
  CallLimitReachedError,
  CallNotActiveError,
  CallNotFoundError,
  CallRateLimitError,
} from "@/lib/services/receptionist-errors";
import type {
  CallLead,
  EndedCall,
  ReceptionistCall,
  ReceptionistChannel,
  StartedCall,
  TranscriptEntry,
} from "@/lib/types/models";
import {
  maxSummaryLength,
  maxTranscriptTextLength,
} from "@/lib/validation/receptionist";

export const refusalReply =
  "Sorry, I can't help with that one. Is there anything about Studio Artemis I can help with?";

const emptyReply = "Sorry, could you say that again?";
const goodbyeReply = "Thanks for calling Studio Artemis. Goodbye!";
const silentCallSummary = "The caller hung up before saying anything.";
const unavailableSummary =
  "No summary could be written for this call; read the transcript.";

// The Messages API expects the conversation to open with the caller.
const callConnectedNote = "(The caller has joined the call.)";

export const callLimits = { maxTurns: 20, maxDurationMs: 5 * 60 * 1000 };

// A reply rarely needs a tool and a follow-up; this only stops a runaway loop.
const maxModelRoundsPerTurn = 3;
// Replies are spoken, so they should be short. A token is about four
// characters, so these leave headroom under the saved length without making
// a cut likely; the text is still cut to fit, since tokens vary in length.
const replyMaxTokens = 1000;
// The summary is rewritten when a turn lands mid-summary; this bounds retries.
const maxEndAttempts = 3;
const summaryMaxTokens = 500;

// What the receptionist service needs from demo access, so a caller can ask
// for the full demo during a call.
type DemoRequests = {
  requestAccessFromCall: (request: {
    input: Extract<
      ReceptionistToolCall,
      { name: "request_full_demo" }
    >["input"];
    callId: string;
  }) => Promise<unknown>;
};

type ReceptionistServiceDependencies = {
  calls: Pick<
    ReceptionistCallsRepository,
    "create" | "findById" | "saveIfUnchanged"
  >;
  model: ConversationModel;
  systemPrompt: string;
  rateLimits: {
    start: RateLimiter;
    turn: RateLimiter;
    end: RateLimiter;
    // Keyed by call id: the replies one call may ask the model for.
    callTurns: RateLimiter;
  };
  now: () => Date;
  generateCallId: () => string;
  demoRequests: DemoRequests;
};

// A gated channel's calls carry the grant they run under. Every later request
// must name the same grant, and a public request (no grant) only reaches
// public calls, so the open browser routes can't drive a gated call.
type CallAccess = { grantId?: string };

type StartCall = CallAccess & {
  channel: ReceptionistChannel;
  clientKey: string;
};

type RunTurn = CallAccess & {
  callId: string;
  utterance: string;
  // Identifies the sender for rate limiting, usually the client IP.
  clientKey: string;
  onText: (delta: string) => void;
};

type EndCall = CallAccess & { callId: string; clientKey: string };

export type TurnOutcome = { callEnded: boolean };

const toModelMessages = (
  transcript: readonly TranscriptEntry[],
): BetaMessageParam[] => {
  const messages = transcript.map(({ role, text }): BetaMessageParam => ({
    role: role === "caller" ? "user" : "assistant",
    content: text,
  }));
  return messages[0]?.role === "assistant"
    ? [{ role: "user", content: callConnectedNote }, ...messages]
    : messages;
};

const textOf = (content: readonly BetaContentBlock[]) =>
  content
    .flatMap((block) => (block.type === "text" ? [block.text] : []))
    .join("")
    .trim();

const toolUsesIn = (content: readonly BetaContentBlock[]) =>
  content.filter(
    (block): block is BetaToolUseBlock => block.type === "tool_use",
  );

type LeadToolCall = Extract<
  ReceptionistToolCall,
  { name: "capture_lead" | "book_discovery_call" }
>;

// A booking stays a booking, and keeps its details, when the caller adds more
// afterwards.
const mergeLead = (
  lead: CallLead | undefined,
  call: LeadToolCall,
): CallLead => {
  const isBooking = call.name === "book_discovery_call";
  return {
    name: call.input.name,
    need: call.input.need,
    email: call.input.email ?? lead?.email,
    phone: call.input.phone ?? lead?.phone,
    preferredTime: isBooking ? call.input.preferredTime : lead?.preferredTime,
    kind: isBooking || lead?.kind === "booking" ? "booking" : "lead",
  };
};

const toolResultFor = (call: ReceptionistToolCall): string => {
  switch (call.name) {
    case "capture_lead":
      return "Saved. Tell the caller the team will follow up.";
    case "book_discovery_call":
      return "Booking request recorded. Tell the caller the team will confirm the time with them.";
    case "request_full_demo":
      return "Demo request sent. Tell the caller the team reviews requests and will email them access.";
    case "end_call":
      return "Call ended.";
  }
};

const demoRequestFailedResult =
  "The demo request couldn't be saved. Apologize and suggest the request form next to the call on the AI assistants page.";

type ToolOutcome = {
  result: BetaToolResultBlockParam;
  lead: CallLead | undefined;
  endsCall: boolean;
};

const toolResult = (
  toolUse: BetaToolUseBlock,
  content: string,
  isError = false,
): BetaToolResultBlockParam => ({
  type: "tool_result",
  tool_use_id: toolUse.id,
  content,
  ...(isError && { is_error: true }),
});

const parseToolUse = (toolUse: BetaToolUseBlock) => {
  try {
    return parseToolCall(toolUse.name, toolUse.input);
  } catch (error) {
    if (!(error instanceof InvalidToolCallError)) throw error;
    // Told to the model, so it can ask the caller again.
    return error;
  }
};

// Joins the text of every model round into one reply, streaming it as it comes.
// A round's deltas are kept verbatim, since one word can span several of them;
// only a new round is set apart from the text before it. A reply too long to
// save is cut at the last clean break not yet streamed, or where streaming
// stopped, so the caller hears exactly what the transcript keeps.
const createReplyCollector = (onText: (delta: string) => void) => {
  let reply = "";
  let isCut = false;

  const emit = (text: string) => {
    if (isCut) return;
    const fitted = truncateText(reply + text, maxTranscriptTextLength);
    isCut = fitted.length < reply.length + text.length;
    const kept = fitted.slice(reply.length);
    if (!kept) return;
    reply += kept;
    onText(kept);
  };

  const startRound = () => {
    let isRoundStart = true;
    return (delta: string) => {
      if (!delta) return;
      const separator =
        isRoundStart && reply && !/\s$/.test(reply) && !/^\s/.test(delta)
          ? " "
          : "";
      isRoundStart = false;
      emit(separator + delta);
    };
  };

  const sayIfSilent = (line: string) => {
    if (!reply.trim()) emit(line);
  };

  return { startRound, sayIfSilent, text: () => reply.trim() };
};

const describeLead = (lead: CallLead | undefined) =>
  lead ? `\n\nDetails recorded (${lead.kind}): ${JSON.stringify(lead)}` : "";

const transcriptForSummary = (call: ReceptionistCall) =>
  call.transcript
    .map(
      ({ role, text }) =>
        `${role === "caller" ? "Caller" : "Receptionist"}: ${text}`,
    )
    .join("\n") + describeLead(call.lead);

export const createReceptionistService = ({
  calls,
  model,
  systemPrompt,
  rateLimits,
  now,
  generateCallId,
  demoRequests,
}: ReceptionistServiceDependencies) => {
  const consume = async (limiter: RateLimiter, clientKey: string) => {
    if (!(await limiter.tryConsume(clientKey))) throw new CallRateLimitError();
  };

  const findCall = async (callId: string) => {
    const call = await calls.findById(callId);
    if (!call) throw new CallNotFoundError();
    return call;
  };

  // A call under another grant answers like a missing one, so its id gives
  // nothing away.
  const findAccessibleCall = async (
    callId: string,
    { grantId }: CallAccess,
  ) => {
    const call = await findCall(callId);
    if (call.grantId !== grantId) throw new CallNotFoundError();
    return call;
  };

  const assertCanTakeTurn = (call: ReceptionistCall) => {
    if (call.status !== "active") throw new CallNotActiveError();
    const elapsed = now().getTime() - call.startedAt.getTime();
    if (
      call.turnCount >= callLimits.maxTurns ||
      elapsed > callLimits.maxDurationMs
    ) {
      throw new CallLimitReachedError();
    }
  };

  const saveOrThrow = async (
    updated: ReceptionistCall,
    previous: ReceptionistCall,
  ) => {
    if (!(await calls.saveIfUnchanged(updated, previous))) {
      throw new CallBusyError();
    }
  };

  // A failed save is told to the model rather than failing the turn, so the
  // caller still hears a reply.
  const requestFullDemo = async (
    toolUse: BetaToolUseBlock,
    call: Extract<ReceptionistToolCall, { name: "request_full_demo" }>,
    callId: string,
  ) => {
    try {
      await demoRequests.requestAccessFromCall({ input: call.input, callId });
      return toolResult(toolUse, toolResultFor(call));
    } catch (error) {
      console.error("Saving a demo request from a call failed.", error);
      return toolResult(toolUse, demoRequestFailedResult, true);
    }
  };

  const runToolCall = async (
    toolUse: BetaToolUseBlock,
    lead: CallLead | undefined,
    callId: string,
  ): Promise<ToolOutcome> => {
    const toolCall = parseToolUse(toolUse);
    if (toolCall instanceof InvalidToolCallError) {
      return {
        result: toolResult(toolUse, toolCall.message, true),
        lead,
        endsCall: false,
      };
    }
    switch (toolCall.name) {
      case "end_call":
        return {
          result: toolResult(toolUse, toolResultFor(toolCall)),
          lead,
          endsCall: true,
        };
      case "request_full_demo":
        return {
          result: await requestFullDemo(toolUse, toolCall, callId),
          lead,
          endsCall: false,
        };
      default:
        return {
          result: toolResult(toolUse, toolResultFor(toolCall)),
          lead: mergeLead(lead, toolCall),
          endsCall: false,
        };
    }
  };

  // Runs every tool call in a reply, in order, against the call's lead.
  const applyToolCalls = async (
    content: readonly BetaContentBlock[],
    lead: CallLead | undefined,
    callId: string,
  ) => {
    const results: BetaToolResultBlockParam[] = [];
    let callEnded = false;
    for (const toolUse of toolUsesIn(content)) {
      const outcome = await runToolCall(toolUse, lead, callId);
      results.push(outcome.result);
      lead = outcome.lead;
      callEnded ||= outcome.endsCall;
    }
    return { results, lead, callEnded };
  };

  const startCall = async ({
    channel,
    grantId,
    clientKey,
  }: StartCall): Promise<StartedCall> => {
    await consume(rateLimits.start, clientKey);

    const startedAt = now();
    const call: ReceptionistCall = {
      id: generateCallId(),
      channel,
      grantId,
      transcript: [
        { role: "receptionist", text: receptionistGreeting, at: startedAt },
      ],
      turnCount: 0,
      status: "active",
      startedAt,
    };
    await calls.create(call);
    return { callId: call.id, greeting: receptionistGreeting };
  };

  // Runs the model until it has a reply for the caller, applying any tool
  // calls to the lead on the way.
  const converse = async (
    call: ReceptionistCall,
    utterance: string,
    onText: (delta: string) => void,
  ) => {
    const messages = [
      ...toModelMessages(call.transcript),
      { role: "user", content: utterance } satisfies BetaMessageParam,
    ];
    const reply = createReplyCollector(onText);
    let lead = call.lead;
    let callEnded = false;

    for (let round = 0; round < maxModelRoundsPerTurn; round += 1) {
      const turn = await model.run({
        system: systemPrompt,
        messages,
        tools: receptionistTools,
        maxTokens: replyMaxTokens,
        onText: reply.startRound(),
      });

      if (turn.stop_reason === "refusal") {
        reply.sayIfSilent(refusalReply);
        break;
      }
      // A reply cut off by the token limit may hold a half-written tool call.
      if (turn.stop_reason !== "tool_use") break;

      const applied = await applyToolCalls(turn.content, lead, call.id);
      lead = applied.lead;
      callEnded = applied.callEnded;
      // After a goodbye there is nothing left to say.
      if (callEnded) break;

      messages.push(
        { role: "assistant", content: turn.content },
        { role: "user", content: applied.results },
      );
    }

    reply.sayIfSilent(callEnded ? goodbyeReply : emptyReply);
    return { replyText: reply.text(), lead, callEnded };
  };

  const runTurn = async ({
    callId,
    grantId,
    utterance,
    clientKey,
    onText,
  }: RunTurn): Promise<TurnOutcome> => {
    await consume(rateLimits.turn, clientKey);
    const call = await findAccessibleCall(callId, { grantId });
    assertCanTakeTurn(call);
    // turnCount only grows once a reply is saved, so turns sent at the same
    // time all pass the check above. This counts each one before the model runs.
    if (!(await rateLimits.callTurns.tryConsume(callId))) {
      throw new CallLimitReachedError();
    }

    const heardAt = now();
    const { replyText, lead, callEnded } = await converse(
      call,
      utterance,
      onText,
    );
    const repliedAt = now();

    const withTurn = (base: ReceptionistCall): ReceptionistCall => ({
      ...base,
      transcript: [
        ...base.transcript,
        { role: "caller", text: utterance, at: heardAt },
        { role: "receptionist", text: replyText, at: repliedAt },
      ],
      turnCount: base.turnCount + 1,
      lead,
      ...(callEnded && { status: "ended", endedAt: repliedAt }),
    });

    if (await calls.saveIfUnchanged(withTurn(call), call)) {
      return { callEnded };
    }
    await saveTurnAfterHangUp(call, withTurn);
    return { callEnded: true };
  };

  // The caller can hang up while a reply is still being written. That turn
  // still belongs in the record, so it is added to the ended call and the
  // summary is written again to include it. Any other change means a second
  // turn raced this one, and the later one loses.
  const saveTurnAfterHangUp = async (
    turnStartedFrom: ReceptionistCall,
    withTurn: (base: ReceptionistCall) => ReceptionistCall,
  ) => {
    const latest = await findCall(turnStartedFrom.id);
    const onlyHungUp =
      latest.status === "ended" &&
      latest.turnCount === turnStartedFrom.turnCount;
    if (!onlyHungUp) throw new CallBusyError();

    await saveOrThrow(await withSummary(withTurn(latest)), latest);
  };

  const summarize = async (call: ReceptionistCall): Promise<string> => {
    if (call.turnCount === 0) return silentCallSummary;

    try {
      const turn = await model.run({
        system: buildSummaryPrompt(),
        messages: [{ role: "user", content: transcriptForSummary(call) }],
        maxTokens: summaryMaxTokens,
      });
      const summary =
        turn.stop_reason === "refusal" ? "" : textOf(turn.content);
      return truncateText(summary, maxSummaryLength) || unavailableSummary;
    } catch (error) {
      // The call still has to end when the model is down; the transcript stays.
      if (!isModelError(error)) throw error;
      console.error("Summarizing a receptionist call failed.", error);
      return unavailableSummary;
    }
  };

  const withSummary = async (
    call: ReceptionistCall,
  ): Promise<ReceptionistCall & { summary: string }> => ({
    ...call,
    summary: await summarize(call),
    status: "ended",
    endedAt: call.endedAt ?? now(),
  });

  const endCall = async ({
    callId,
    grantId,
    clientKey,
  }: EndCall): Promise<EndedCall> => {
    await consume(rateLimits.end, clientKey);
    await findAccessibleCall(callId, { grantId });

    // A turn that lands while the summary is being written changes the call,
    // so the summary is written again from the new transcript.
    for (let attempt = 0; attempt < maxEndAttempts; attempt += 1) {
      const call = await findCall(callId);
      if (call.summary) {
        return { summary: call.summary, lead: call.lead ?? null };
      }
      const ended = await withSummary(call);
      if (await calls.saveIfUnchanged(ended, call)) {
        return { summary: ended.summary, lead: call.lead ?? null };
      }
    }
    throw new CallBusyError();
  };

  return { startCall, runTurn, endCall };
};

export type ReceptionistService = ReturnType<typeof createReceptionistService>;

const generateCallId = () => randomBytes(32).toString("base64url");

const tenMinutes = 10 * 60 * 1000;
const fiveMinutes = 5 * 60 * 1000;

// The public demo shows "coming soon" until the owner adds an Anthropic key.
export const isReceptionistDemoAvailable = (): boolean =>
  isAnthropicConfigured();

let receptionistService: ReceptionistService | undefined;

// Throws AnthropicNotConfiguredError while ANTHROPIC_API_KEY is unset.
export const getReceptionistService = (): ReceptionistService => {
  if (receptionistService) return receptionistService;
  const db = getAdminFirestore();
  const rateLimits = createRateLimitsRepository(db);
  receptionistService = createReceptionistService({
    calls: createReceptionistCallsRepository(db),
    model: getConversationModel(),
    systemPrompt: buildReceptionistSystemPrompt({
      bookingUrl: clientEnv.NEXT_PUBLIC_BOOKING_URL,
    }),
    rateLimits: {
      start: createRateLimiter({
        rateLimits,
        name: "call-start",
        limit: 5,
        windowMs: tenMinutes,
      }),
      turn: createRateLimiter({
        rateLimits,
        name: "call-turn",
        limit: 40,
        windowMs: fiveMinutes,
      }),
      end: createRateLimiter({
        rateLimits,
        name: "call-end",
        limit: 10,
        windowMs: fiveMinutes,
      }),
      // Twice the longest call, so no turn is forgotten while one is running.
      callTurns: createRateLimiter({
        rateLimits,
        name: "call-turns",
        limit: callLimits.maxTurns,
        windowMs: 2 * callLimits.maxDurationMs,
      }),
    },
    now: () => new Date(),
    generateCallId,
    demoRequests: getDemoAccessService(),
  });
  return receptionistService;
};
