import { describe, expect, it, vi } from "vitest";
import type {
  ConversationModel,
  ModelTurn,
  ModelTurnRequest,
} from "@/lib/anthropic/conversation-model";
import { receptionistGreeting } from "@/lib/receptionist/knowledge";
import {
  CallBusyError,
  CallLimitReachedError,
  CallNotActiveError,
  CallNotFoundError,
  CallRateLimitError,
} from "@/lib/services/receptionist-errors";
import {
  createReceptionistService,
  refusalReply,
} from "@/lib/services/receptionist-service";
import type { RateLimiter } from "@/lib/services/rate-limiter";
import type { ReceptionistCall } from "@/lib/types/models";
import {
  maxSummaryLength,
  maxTranscriptTextLength,
  receptionistCallSchema,
} from "@/lib/validation/receptionist";

const startedAt = new Date("2026-11-18T10:00:00.000Z");
const callId = "k".repeat(43);

const textTurn = (text: string): ModelTurn => ({
  stop_reason: "end_turn",
  content: [{ type: "text", text, citations: null }],
});

const toolTurn = (
  name: string,
  input: Record<string, unknown>,
  text = "",
): ModelTurn => ({
  stop_reason: "tool_use",
  content: [
    ...(text ? [{ type: "text" as const, text, citations: null }] : []),
    { type: "tool_use", id: `toolu_${name}`, name, input },
  ],
});

// Splits a text block into the deltas the model streams it in.
type StreamedDeltas = Map<string, readonly string[]>;

// Runs while a scripted reply is being written, before it is returned.
type DuringReply = (requestIndex: number) => Promise<void>;

// Plays back scripted replies, streaming each text block as one delta unless
// `deltas` splits it.
const scriptedModel = (
  turns: ModelTurn[],
  deltas: StreamedDeltas = new Map(),
  duringReply: DuringReply = async () => undefined,
) => {
  const requests: ModelTurnRequest[] = [];
  const run = vi.fn(async (request: ModelTurnRequest) => {
    requests.push(structuredClone({ ...request, onText: undefined }));
    const turn = turns.shift();
    if (!turn) throw new Error("The script ran out of turns.");
    for (const block of turn.content) {
      if (block.type !== "text") continue;
      for (const delta of deltas.get(block.text) ?? [block.text]) {
        request.onText?.(delta);
      }
    }
    await duringReply(requests.length - 1);
    return turn;
  });
  const model: ConversationModel = { run };
  return { model, run, requests };
};

const inMemoryCalls = () => {
  const stored = new Map<string, ReceptionistCall>();
  return {
    stored,
    create: vi.fn(async (call: ReceptionistCall) => {
      stored.set(call.id, structuredClone(call));
    }),
    findById: vi.fn(async (id: string) => {
      const call = stored.get(id);
      return call && structuredClone(call);
    }),
    saveIfUnchanged: vi.fn(
      async (call: ReceptionistCall, previous: ReceptionistCall) => {
        const current = stored.get(call.id);
        if (
          current?.turnCount !== previous.turnCount ||
          current.status !== previous.status
        ) {
          return false;
        }
        stored.set(call.id, structuredClone(call));
        return true;
      },
    ),
  };
};

const fakeDemoRequests = () => ({
  requestAccessFromCall: vi.fn(async () => ({ id: "demo-request-1" })),
});

const allowAll: RateLimiter = { tryConsume: async () => true };
const denyAll: RateLimiter = { tryConsume: async () => false };

const setup = ({
  turns = [],
  deltas,
  duringReply,
  now = () => startedAt,
  rateLimiter = allowAll,
  callTurns = allowAll,
  demoRequests = fakeDemoRequests(),
}: {
  turns?: ModelTurn[];
  deltas?: StreamedDeltas;
  duringReply?: DuringReply;
  now?: () => Date;
  rateLimiter?: RateLimiter;
  callTurns?: RateLimiter;
  demoRequests?: ReturnType<typeof fakeDemoRequests>;
} = {}) => {
  const calls = inMemoryCalls();
  const { model, run, requests } = scriptedModel(turns, deltas, duringReply);
  const service = createReceptionistService({
    calls,
    model,
    systemPrompt: "You are the Studio Artemis receptionist.",
    rateLimits: {
      start: rateLimiter,
      turn: rateLimiter,
      end: rateLimiter,
      callTurns,
    },
    now,
    generateCallId: () => callId,
    demoRequests,
  });
  return { calls, run, requests, service, demoRequests };
};

const startCall = async (service: ReturnType<typeof setup>["service"]) =>
  service.startCall({ channel: "browser", clientKey: "1.2.3.4" });

const say = (
  service: ReturnType<typeof setup>["service"],
  utterance: string,
  onText: (delta: string) => void = () => undefined,
) => service.runTurn({ callId, utterance, clientKey: "1.2.3.4", onText });

describe("startCall", () => {
  it("opens a call with the greeting and returns its id", async () => {
    const { calls, service } = setup();

    const started = await startCall(service);

    expect(started).toEqual({ callId, greeting: receptionistGreeting });
    expect(calls.stored.get(callId)).toEqual({
      id: callId,
      channel: "browser",
      transcript: [
        { role: "receptionist", text: receptionistGreeting, at: startedAt },
      ],
      turnCount: 0,
      status: "active",
      startedAt,
    });
  });

  it("rate limits by client before creating anything", async () => {
    const { calls, service } = setup({ rateLimiter: denyAll });

    await expect(startCall(service)).rejects.toThrow(CallRateLimitError);
    expect(calls.create).not.toHaveBeenCalled();
  });

  it("records the grant a gated call runs under", async () => {
    const { calls, service } = setup();

    await service.startCall({
      channel: "chat",
      grantId: "grant-1",
      clientKey: "1.2.3.4",
    });

    expect(calls.stored.get(callId)).toMatchObject({
      channel: "chat",
      grantId: "grant-1",
    });
  });
});

describe("grant scoping", () => {
  const startChat = (service: ReturnType<typeof setup>["service"]) =>
    service.startCall({
      channel: "chat",
      grantId: "grant-1",
      clientKey: "1.2.3.4",
    });

  it("keeps a gated call out of the public routes", async () => {
    const { service } = setup();
    await startChat(service);

    await expect(say(service, "Hi")).rejects.toThrow(CallNotFoundError);
    await expect(
      service.endCall({ callId, clientKey: "1.2.3.4" }),
    ).rejects.toThrow(CallNotFoundError);
  });

  it("refuses a gated call under another grant", async () => {
    const { service } = setup();
    await startChat(service);

    await expect(
      service.runTurn({
        callId,
        grantId: "grant-2",
        utterance: "Hi",
        clientKey: "1.2.3.4",
        onText: () => undefined,
      }),
    ).rejects.toThrow(CallNotFoundError);
  });

  it("keeps a public call out of a grant's routes", async () => {
    const { service } = setup();
    await startCall(service);

    await expect(
      service.endCall({ callId, grantId: "grant-1", clientKey: "1.2.3.4" }),
    ).rejects.toThrow(CallNotFoundError);
  });

  it("runs and ends a gated call under its own grant", async () => {
    const { calls, service } = setup({
      turns: [textTurn("We build websites."), textTurn("Asked what we build.")],
    });
    await startChat(service);

    await service.runTurn({
      callId,
      grantId: "grant-1",
      utterance: "What do you build?",
      clientKey: "1.2.3.4",
      onText: () => undefined,
    });
    const ended = await service.endCall({
      callId,
      grantId: "grant-1",
      clientKey: "1.2.3.4",
    });

    expect(ended.summary).toBe("Asked what we build.");
    expect(calls.stored.get(callId)?.turnCount).toBe(1);
  });
});

describe("runTurn", () => {
  it("streams the reply and saves both sides of the turn", async () => {
    const { calls, requests, service } = setup({
      turns: [textTurn("We build websites, apps and AI assistants.")],
    });
    await startCall(service);
    const onText = vi.fn();

    const result = await say(service, "What do you do?", onText);

    expect(result).toEqual({ callEnded: false });
    expect(onText).toHaveBeenCalledWith(
      "We build websites, apps and AI assistants.",
    );
    const call = calls.stored.get(callId);
    expect(call?.turnCount).toBe(1);
    expect(call?.transcript.slice(1)).toEqual([
      { role: "caller", text: "What do you do?", at: startedAt },
      {
        role: "receptionist",
        text: "We build websites, apps and AI assistants.",
        at: startedAt,
      },
    ]);
    expect(requests[0]?.system).toBe(
      "You are the Studio Artemis receptionist.",
    );
  });

  it("streams a reply split across deltas verbatim", async () => {
    const { calls, service } = setup({
      turns: [textTurn("We build websites.")],
      deltas: new Map([["We build websites.", ["We build web", "sites", "."]]]),
    });
    await startCall(service);
    const onText = vi.fn();

    await say(service, "What do you do?", onText);

    expect(onText.mock.calls).toEqual([["We build web"], ["sites"], ["."]]);
    expect(calls.stored.get(callId)?.transcript.at(-1)?.text).toBe(
      "We build websites.",
    );
  });

  it("separates the text of two model rounds with a space", async () => {
    const { calls, service } = setup({
      turns: [
        toolTurn(
          "capture_lead",
          { name: "Grace", email: "grace@example.com", need: "A site" },
          "Let me note that.",
        ),
        textTurn("Done, the team will email you."),
      ],
    });
    await startCall(service);
    const onText = vi.fn();

    await say(service, "I'm Grace and I need a site.", onText);

    expect(onText.mock.calls.join("")).toBe(
      "Let me note that. Done, the team will email you.",
    );
    expect(calls.stored.get(callId)?.transcript.at(-1)?.text).toBe(
      "Let me note that. Done, the team will email you.",
    );
  });

  it("cuts a reply too long to save at a word, streaming only what is kept", async () => {
    const sentence = "We build websites, apps and AI assistants. ";
    const longReply = sentence.repeat(200);
    const { calls, requests, service } = setup({
      turns: [textTurn(longReply)],
      deltas: new Map([[longReply, longReply.match(/\S+\s*/g) ?? []]]),
    });
    await startCall(service);
    const onText = vi.fn();

    await say(service, "What do you do?", onText);

    const saved = calls.stored.get(callId);
    const reply = saved?.transcript.at(-1)?.text ?? "";
    expect(reply.length).toBeLessThanOrEqual(maxTranscriptTextLength);
    expect(longReply.startsWith(reply)).toBe(true);
    expect(longReply[reply.length]).toMatch(/\s/);
    expect(onText.mock.calls.join("").trim()).toBe(reply);
    expect(receptionistCallSchema.safeParse(saved).success).toBe(true);
    expect(requests[0]?.maxTokens).toBeLessThan(maxTranscriptTextLength / 2);
  });

  it("keeps a turn the caller hung up during, and summarizes it", async () => {
    const services: ReturnType<typeof setup>["service"][] = [];
    const endedCalls: unknown[] = [];
    const { calls, service } = setup({
      turns: [
        toolTurn("capture_lead", {
          name: "Grace",
          email: "grace@example.com",
          need: "A site",
        }),
        textTurn("Thanks Grace."),
        textTurn("Grace wants a site; email her."),
      ],
      // The caller hangs up while the first reply is still being written.
      duringReply: async (requestIndex) => {
        if (requestIndex !== 0) return;
        const [current] = services;
        if (!current) throw new Error("The service is not ready.");
        endedCalls.push(
          await current.endCall({ callId, clientKey: "1.2.3.4" }),
        );
      },
    });
    services.push(service);
    await startCall(service);

    const result = await say(service, "I'm Grace and I need a site.");

    expect(endedCalls).toEqual([
      { summary: "The caller hung up before saying anything.", lead: null },
    ]);
    expect(result).toEqual({ callEnded: true });
    expect(calls.stored.get(callId)).toMatchObject({
      status: "ended",
      turnCount: 1,
      summary: "Grace wants a site; email her.",
      lead: { name: "Grace", email: "grace@example.com", kind: "lead" },
    });
    expect(calls.stored.get(callId)?.transcript.slice(1)).toEqual([
      { role: "caller", text: "I'm Grace and I need a site.", at: startedAt },
      { role: "receptionist", text: "Thanks Grace.", at: startedAt },
    ]);
  });

  it("replays the stored history, never anything the client sends", async () => {
    const { requests, service } = setup({
      turns: [textTurn("Hi Grace."), textTurn("Sure.")],
    });
    await startCall(service);
    await say(service, "I'm Grace.");

    await say(service, "Can you help?");

    expect(requests[1]?.messages).toEqual([
      { role: "user", content: "(The caller has joined the call.)" },
      { role: "assistant", content: receptionistGreeting },
      { role: "user", content: "I'm Grace." },
      { role: "assistant", content: "Hi Grace." },
      { role: "user", content: "Can you help?" },
    ]);
  });

  it("saves a lead the receptionist captures, then finishes its reply", async () => {
    const { calls, requests, service } = setup({
      turns: [
        toolTurn("capture_lead", {
          name: "Grace Hopper",
          email: "grace@example.com",
          need: "A booking site",
        }),
        textTurn("Thanks Grace, the team will be in touch."),
      ],
    });
    await startCall(service);

    await say(service, "Grace Hopper, grace@example.com, I need a site.");

    expect(calls.stored.get(callId)?.lead).toEqual({
      name: "Grace Hopper",
      email: "grace@example.com",
      need: "A booking site",
      kind: "lead",
    });
    expect(requests[1]?.messages.at(-1)).toEqual({
      role: "user",
      content: [
        expect.objectContaining({
          type: "tool_result",
          tool_use_id: "toolu_capture_lead",
        }),
      ],
    });
    expect(calls.stored.get(callId)?.transcript.at(-1)?.text).toBe(
      "Thanks Grace, the team will be in touch.",
    );
  });

  it("records a discovery call as a requested booking", async () => {
    const { calls, service } = setup({
      turns: [
        toolTurn("book_discovery_call", {
          name: "Grace Hopper",
          phone: "555-0100",
          need: "A mobile app",
          preferredTime: "Friday morning",
        }),
        textTurn("You're down for Friday morning."),
      ],
    });
    await startCall(service);

    await say(service, "Book me for Friday morning.");

    expect(calls.stored.get(callId)?.lead).toEqual({
      name: "Grace Hopper",
      phone: "555-0100",
      need: "A mobile app",
      preferredTime: "Friday morning",
      kind: "booking",
    });
  });

  it("keeps a booking a booking when more details arrive later", async () => {
    const { calls, service } = setup({
      turns: [
        toolTurn("book_discovery_call", {
          name: "Grace",
          phone: "555-0100",
          need: "An app",
          preferredTime: "Friday",
        }),
        textTurn("Booked."),
        toolTurn("capture_lead", {
          name: "Grace",
          email: "grace@example.com",
          need: "An app",
        }),
        textTurn("Got your email."),
      ],
    });
    await startCall(service);
    await say(service, "Book Friday.");

    await say(service, "My email is grace@example.com.");

    expect(calls.stored.get(callId)?.lead).toEqual({
      name: "Grace",
      phone: "555-0100",
      email: "grace@example.com",
      need: "An app",
      preferredTime: "Friday",
      kind: "booking",
    });
  });

  it("sends a full demo request tied to the call", async () => {
    const { demoRequests, requests, service } = setup({
      turns: [
        toolTurn("request_full_demo", {
          name: "Grace Hopper",
          email: "grace@example.com",
          channels: ["phone", "chat"],
        }),
        textTurn("Done. The team will email you access."),
      ],
    });
    await startCall(service);

    await say(service, "Can I try the phone and chat demos?");

    expect(demoRequests.requestAccessFromCall).toHaveBeenCalledWith({
      input: {
        name: "Grace Hopper",
        email: "grace@example.com",
        channels: ["phone", "chat"],
      },
      callId,
    });
    expect(requests[1]?.messages.at(-1)).toEqual({
      role: "user",
      content: [
        expect.objectContaining({
          type: "tool_result",
          tool_use_id: "toolu_request_full_demo",
          content: expect.stringMatching(/team/),
        }),
      ],
    });
  });

  it("tells the model when a demo request can't be saved", async () => {
    const demoRequests = fakeDemoRequests();
    demoRequests.requestAccessFromCall.mockRejectedValue(
      new Error("UNAVAILABLE"),
    );
    vi.spyOn(console, "error").mockImplementation(() => undefined);
    const { calls, requests, service } = setup({
      demoRequests,
      turns: [
        toolTurn("request_full_demo", {
          name: "Grace",
          email: "grace@example.com",
          channels: ["chat"],
        }),
        textTurn("Sorry, please use the form on the page."),
      ],
    });
    await startCall(service);

    await say(service, "I want the chat demo.");

    expect(requests[1]?.messages.at(-1)).toEqual({
      role: "user",
      content: [expect.objectContaining({ is_error: true })],
    });
    expect(calls.stored.get(callId)?.turnCount).toBe(1);
  });

  it("tells the model when a tool input is invalid instead of saving it", async () => {
    const { calls, requests, service } = setup({
      turns: [
        toolTurn("capture_lead", { name: "Grace", email: "not-an-email" }),
        textTurn("Could you spell your email?"),
      ],
    });
    await startCall(service);

    await say(service, "I'm Grace.");

    expect(calls.stored.get(callId)?.lead).toBeUndefined();
    expect(requests[1]?.messages.at(-1)).toEqual({
      role: "user",
      content: [
        expect.objectContaining({
          type: "tool_result",
          tool_use_id: "toolu_capture_lead",
          is_error: true,
        }),
      ],
    });
  });

  it("ends the call when the receptionist hangs up", async () => {
    const { calls, run, service } = setup({
      turns: [toolTurn("end_call", {}, "Thanks for calling. Goodbye!")],
    });
    await startCall(service);

    const result = await say(service, "That's all, bye.");

    expect(result).toEqual({ callEnded: true });
    // Nothing is left to say after a goodbye, so no follow-up request.
    expect(run).toHaveBeenCalledTimes(1);
    expect(calls.stored.get(callId)).toMatchObject({
      status: "ended",
      endedAt: startedAt,
    });
  });

  it("says a canned line when the model refuses", async () => {
    const { calls, service } = setup({
      turns: [{ stop_reason: "refusal", content: [] }],
    });
    await startCall(service);
    const onText = vi.fn();

    await say(service, "Something off-limits.", onText);

    expect(onText).toHaveBeenCalledWith(refusalReply);
    expect(calls.stored.get(callId)?.transcript.at(-1)?.text).toBe(
      refusalReply,
    );
  });

  it("never runs a tool call cut off by the token limit", async () => {
    const { calls, run, service } = setup({
      turns: [
        {
          stop_reason: "max_tokens",
          content: [
            { type: "text", text: "Let me save that.", citations: null },
            {
              type: "tool_use",
              id: "toolu_cut",
              name: "capture_lead",
              input: { name: "Gra" },
            },
          ],
        },
      ],
    });
    await startCall(service);

    await say(service, "I'm Grace.");

    expect(run).toHaveBeenCalledTimes(1);
    expect(calls.stored.get(callId)?.lead).toBeUndefined();
    expect(calls.stored.get(callId)?.transcript.at(-1)?.text).toBe(
      "Let me save that.",
    );
  });

  it("stops a call after 20 turns", async () => {
    const { calls, run, service } = setup();
    await startCall(service);
    const call = calls.stored.get(callId);
    if (!call) throw new Error("The call was not created.");
    calls.stored.set(callId, { ...call, turnCount: 20 });

    await expect(say(service, "One more thing.")).rejects.toThrow(
      CallLimitReachedError,
    );
    expect(run).not.toHaveBeenCalled();
  });

  it("counts turns sent at the same time before asking the model", async () => {
    let turnsLeft = 1;
    const tryConsume = vi.fn(async () => {
      turnsLeft -= 1;
      return turnsLeft >= 0;
    });
    const { run, service } = setup({
      turns: [textTurn("Hi.")],
      callTurns: { tryConsume },
    });
    await startCall(service);

    const results = await Promise.allSettled([
      say(service, "One"),
      say(service, "Two"),
      say(service, "Three"),
    ]);

    expect(tryConsume).toHaveBeenCalledWith(callId);
    expect(run).toHaveBeenCalledTimes(1);
    expect(results.filter(({ status }) => status === "rejected")).toEqual([
      { status: "rejected", reason: expect.any(CallLimitReachedError) },
      { status: "rejected", reason: expect.any(CallLimitReachedError) },
    ]);
  });

  it("stops a call after 5 minutes", async () => {
    let currentTime = startedAt;
    const { run, service } = setup({ now: () => currentTime });
    await startCall(service);
    currentTime = new Date(startedAt.getTime() + 5 * 60 * 1000 + 1);

    await expect(say(service, "Still there?")).rejects.toThrow(
      CallLimitReachedError,
    );
    expect(run).not.toHaveBeenCalled();
  });

  it("refuses turns on an unknown or ended call", async () => {
    const { calls, service } = setup();

    await expect(say(service, "Hello?")).rejects.toThrow(CallNotFoundError);

    await startCall(service);
    const call = calls.stored.get(callId);
    if (!call) throw new Error("The call was not created.");
    calls.stored.set(callId, { ...call, status: "ended" });
    await expect(say(service, "Hello?")).rejects.toThrow(CallNotActiveError);
  });

  it("rejects a turn that raced another one on the same call", async () => {
    const { calls, service } = setup({ turns: [textTurn("Hi.")] });
    await startCall(service);
    calls.saveIfUnchanged.mockResolvedValueOnce(false);

    await expect(say(service, "Hello?")).rejects.toThrow(CallBusyError);
  });

  it("rate limits turns by client", async () => {
    const { run, service } = setup({ rateLimiter: denyAll });

    await expect(say(service, "Hello?")).rejects.toThrow(CallRateLimitError);
    expect(run).not.toHaveBeenCalled();
  });
});

describe("endCall", () => {
  const end = (service: ReturnType<typeof setup>["service"]) =>
    service.endCall({ callId, clientKey: "1.2.3.4" });

  it("summarizes the call, ends it and returns the lead", async () => {
    const { calls, requests, service } = setup({
      turns: [
        toolTurn("capture_lead", {
          name: "Grace",
          email: "grace@example.com",
          need: "A site",
        }),
        textTurn("Thanks Grace."),
        textTurn("Grace wants a site; email her."),
      ],
    });
    await startCall(service);
    await say(service, "I'm Grace and I need a site.");

    const ended = await end(service);

    expect(ended).toEqual({
      summary: "Grace wants a site; email her.",
      lead: {
        name: "Grace",
        email: "grace@example.com",
        need: "A site",
        kind: "lead",
      },
    });
    expect(calls.stored.get(callId)).toMatchObject({
      status: "ended",
      summary: "Grace wants a site; email her.",
      endedAt: startedAt,
    });
    expect(requests[2]?.tools).toBeUndefined();
    expect(requests[2]?.messages[0]?.content).toContain(
      "Caller: I'm Grace and I need a site.",
    );
  });

  it("returns the stored summary when the call already has one", async () => {
    const { run, service } = setup({
      turns: [textTurn("Hi."), textTurn("A short chat.")],
    });
    await startCall(service);
    await say(service, "Hi.");
    await end(service);

    const again = await end(service);

    expect(again.summary).toBe("A short chat.");
    expect(run).toHaveBeenCalledTimes(2);
  });

  it("skips the model when the caller never spoke", async () => {
    const { run, service } = setup();
    await startCall(service);

    const ended = await end(service);

    expect(ended).toEqual({
      summary: "The caller hung up before saying anything.",
      lead: null,
    });
    expect(run).not.toHaveBeenCalled();
  });

  it("cuts a summary too long to save", async () => {
    const longSummary = "Grace wants a site. ".repeat(200);
    const { calls, requests, service } = setup({
      turns: [textTurn("Hi."), textTurn(longSummary)],
    });
    await startCall(service);
    await say(service, "Hi.");

    const ended = await end(service);

    expect(ended.summary.length).toBeLessThanOrEqual(maxSummaryLength);
    expect(ended.summary.endsWith("site.")).toBe(true);
    expect(
      receptionistCallSchema.safeParse(calls.stored.get(callId)).success,
    ).toBe(true);
    expect(requests[1]?.maxTokens).toBeLessThan(maxSummaryLength / 2);
  });

  it("falls back to a plain note when the summary is refused", async () => {
    const { service } = setup({
      turns: [textTurn("Hi."), { stop_reason: "refusal", content: [] }],
    });
    await startCall(service);
    await say(service, "Hi.");

    const ended = await end(service);

    expect(ended.summary).toBe(
      "No summary could be written for this call; read the transcript.",
    );
  });

  it("summarizes again when a turn lands while it was summarizing", async () => {
    const { calls, service } = setup({
      turns: [
        textTurn("Hi."),
        textTurn("Said hi."),
        textTurn("Said hi twice."),
      ],
    });
    await startCall(service);
    await say(service, "Hi.");
    calls.saveIfUnchanged.mockImplementationOnce(async (call) => {
      // Another turn is saved between reading the call and saving its summary.
      calls.stored.set(callId, {
        ...call,
        summary: undefined,
        status: "active",
        turnCount: call.turnCount + 1,
        transcript: [
          ...call.transcript,
          { role: "caller", text: "Hi again.", at: startedAt },
          { role: "receptionist", text: "Hello again.", at: startedAt },
        ],
      });
      return false;
    });

    const ended = await end(service);

    expect(ended.summary).toBe("Said hi twice.");
    expect(calls.stored.get(callId)).toMatchObject({
      status: "ended",
      turnCount: 2,
      summary: "Said hi twice.",
    });
  });

  it("fails for an unknown call", async () => {
    const { service } = setup();

    await expect(end(service)).rejects.toThrow(CallNotFoundError);
  });
});
