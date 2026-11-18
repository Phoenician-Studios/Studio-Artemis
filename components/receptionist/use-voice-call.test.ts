import { act, renderHook } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { SpeechRecognitionLike } from "@/components/receptionist/speech-api";
import { useVoiceCall } from "@/components/receptionist/use-voice-call";
import { callNotices } from "@/lib/content/receptionist-demo";

const callId = "v".repeat(43);
const recognizers: FakeRecognition[] = [];
const spoken: FakeUtterance[] = [];

class FakeRecognition implements SpeechRecognitionLike {
  lang = "";
  continuous = false;
  interimResults = false;
  maxAlternatives = 1;
  onresult: SpeechRecognitionLike["onresult"] = null;
  onerror: SpeechRecognitionLike["onerror"] = null;
  onend: SpeechRecognitionLike["onend"] = null;
  start = vi.fn();
  abort = vi.fn(() => this.onend?.());

  constructor() {
    recognizers.push(this);
  }
}

class FakeUtterance {
  lang = "";
  onend: (() => void) | null = null;
  onerror: (() => void) | null = null;
  constructor(readonly text: string) {}
}

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status });

const routes: Record<string, () => Response> = {
  "/api/receptionist/calls": () =>
    json({ callId, greeting: "Hi, how can I help?" }, 201),
  [`/api/receptionist/calls/${callId}/turns`]: () =>
    new Response(
      '{"type":"text","text":"We build apps."}\n{"type":"done","callEnded":false}\n',
    ),
  [`/api/receptionist/calls/${callId}/end`]: () =>
    json({ summary: "Asked about apps.", lead: null }),
};

const finishSpeaking = () => {
  for (const utterance of spoken.splice(0)) utterance.onend?.();
};

const latestRecognizer = () => {
  const recognizer = recognizers.at(-1);
  if (!recognizer) throw new Error("Nothing is listening.");
  return recognizer;
};

beforeEach(() => {
  vi.stubGlobal(
    "fetch",
    vi.fn(async (url: string) => {
      const route = routes[url];
      if (!route) throw new Error(`No fake for ${url}`);
      return route();
    }),
  );
  vi.stubGlobal("SpeechSynthesisUtterance", FakeUtterance);
  vi.stubGlobal("speechSynthesis", {
    speak: (utterance: FakeUtterance) => spoken.push(utterance),
    cancel: vi.fn(),
  });
});

afterEach(() => {
  vi.unstubAllGlobals();
  recognizers.length = 0;
  spoken.length = 0;
});

describe("useVoiceCall", () => {
  it("speaks, then listens, then sends what it heard", async () => {
    vi.stubGlobal("SpeechRecognition", FakeRecognition);
    const { result } = renderHook(() => useVoiceCall());

    await act(() => result.current.start());
    expect(spoken.map(({ text }) => text)).toEqual(["Hi, how can I help?"]);
    expect(result.current.status).toBe("speaking");
    expect(recognizers).toHaveLength(0);

    act(() => finishSpeaking());
    expect(result.current.status).toBe("listening");

    await act(async () => {
      const recognizer = latestRecognizer();
      recognizer.onresult?.({
        results: [
          Object.assign([{ transcript: "Do you build apps?" }], {
            isFinal: true,
          }),
        ],
      });
      recognizer.onend?.();
    });

    await vi.waitFor(() =>
      expect(result.current.transcript.at(-1)).toEqual({
        role: "receptionist",
        text: "We build apps.",
      }),
    );
    expect(spoken.map(({ text }) => text)).toEqual(["We build apps."]);

    act(() => finishSpeaking());
    expect(recognizers).toHaveLength(2);
    expect(result.current.status).toBe("listening");
  });

  it("falls back to typing without speech recognition", async () => {
    const { result } = renderHook(() => useVoiceCall());

    await act(() => result.current.start());
    act(() => finishSpeaking());

    expect(result.current.canTalk).toBe(false);
    expect(result.current.status).toBe("waiting");
    expect(result.current.canSend).toBe(true);
  });

  it("switches to typing when the microphone is blocked", async () => {
    vi.stubGlobal("SpeechRecognition", FakeRecognition);
    const { result } = renderHook(() => useVoiceCall());
    await act(() => result.current.start());
    act(() => finishSpeaking());

    act(() => {
      latestRecognizer().onerror?.({ error: "not-allowed" });
      latestRecognizer().onend?.();
    });

    expect(result.current.canTalk).toBe(false);
    expect(result.current.notice).toBe(callNotices.microphoneBlocked);
  });

  it("switches to typing when there is no usable microphone", async () => {
    vi.stubGlobal("SpeechRecognition", FakeRecognition);
    const { result } = renderHook(() => useVoiceCall());
    await act(() => result.current.start());
    act(() => finishSpeaking());

    act(() => {
      latestRecognizer().onerror?.({ error: "audio-capture" });
      latestRecognizer().onend?.();
    });

    expect(result.current.canTalk).toBe(false);
    expect(result.current.notice).toBe(callNotices.microphoneMissing);
  });

  it("keeps talking available after nothing was heard", async () => {
    vi.stubGlobal("SpeechRecognition", FakeRecognition);
    const { result } = renderHook(() => useVoiceCall());
    await act(() => result.current.start());
    act(() => finishSpeaking());

    act(() => {
      latestRecognizer().onerror?.({ error: "no-speech" });
      latestRecognizer().onend?.();
    });

    expect(result.current.canTalk).toBe(true);
    expect(result.current.notice).toBe(callNotices.notHeard);
  });

  it("lets the caller type instead and stops listening", async () => {
    vi.stubGlobal("SpeechRecognition", FakeRecognition);
    const { result } = renderHook(() => useVoiceCall());
    await act(() => result.current.start());
    act(() => finishSpeaking());

    act(() => result.current.typeInstead());

    expect(result.current.canTalk).toBe(false);
    expect(latestRecognizer().abort).toHaveBeenCalled();
    await act(async () => {
      void result.current.send("Do you build apps?");
    });
    await vi.waitFor(() =>
      expect(result.current.transcript.at(-1)?.text).toBe("We build apps."),
    );
    act(() => finishSpeaking());
    expect(recognizers).toHaveLength(1);
  });

  it("neither speaks nor listens again when hung up mid-reply", async () => {
    vi.stubGlobal("SpeechRecognition", FakeRecognition);
    const turnsUrl = `/api/receptionist/calls/${callId}/turns`;
    const defaultTurn = routes[turnsUrl];
    const encoder = new TextEncoder();
    let reply: ReadableStreamDefaultController<Uint8Array> | undefined;
    routes[turnsUrl] = () =>
      new Response(
        new ReadableStream<Uint8Array>({
          start: (controller) => {
            reply = controller;
          },
        }),
      );
    const { result } = renderHook(() => useVoiceCall());
    await act(() => result.current.start());
    act(() => finishSpeaking());

    await act(async () => {
      void result.current.send("Do you build apps?");
    });
    await vi.waitFor(() => expect(reply).toBeDefined());
    if (defaultTurn) routes[turnsUrl] = defaultTurn;
    act(() => result.current.hangUp());
    const recognizersAtHangUp = recognizers.length;
    await act(async () => {
      reply?.enqueue(
        encoder.encode(
          '{"type":"text","text":"We build apps."}\n{"type":"done","callEnded":false}\n',
        ),
      );
      reply?.close();
    });

    await vi.waitFor(() => expect(result.current.status).toBe("ended"));
    expect(spoken).toEqual([]);
    expect(recognizers).toHaveLength(recognizersAtHangUp);
  });

  it("stops talking and listening on hang up, then shows the summary", async () => {
    vi.stubGlobal("SpeechRecognition", FakeRecognition);
    const { result } = renderHook(() => useVoiceCall());
    await act(() => result.current.start());
    act(() => finishSpeaking());

    await act(async () => result.current.hangUp());

    await vi.waitFor(() => expect(result.current.status).toBe("ended"));
    expect(latestRecognizer().abort).toHaveBeenCalled();
    expect(result.current.endedCall?.summary).toBe("Asked about apps.");
  });
});
