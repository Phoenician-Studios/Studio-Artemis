import { act, renderHook, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { useReceptionistCall } from "@/components/receptionist/use-receptionist-call";
import { callNotices } from "@/lib/content/receptionist-demo";

const callId = "r".repeat(43);
const greeting = "Hi, thanks for calling Studio Artemis.";

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json" },
  });

const ndjson = (events: readonly unknown[]) =>
  new Response(events.map((event) => `${JSON.stringify(event)}\n`).join(""), {
    headers: { "Content-Type": "application/x-ndjson" },
  });

type Route = (body: unknown) => Response;

const fakeApi = (routes: Record<string, Route>) =>
  vi.fn(async (url: string, init?: RequestInit) => {
    const route = routes[url];
    if (!route) throw new Error(`No fake for ${url}`);
    const body: unknown =
      typeof init?.body === "string" ? JSON.parse(init.body) : undefined;
    return route(body);
  });

const callRoutes = (overrides: Record<string, Route> = {}) => ({
  "/api/receptionist/calls": () => json({ callId, greeting }, 201),
  [`/api/receptionist/calls/${callId}/turns`]: () =>
    ndjson([
      { type: "text", text: "We build websites. " },
      { type: "text", text: "And apps too" },
      { type: "done", callEnded: false },
    ]),
  [`/api/receptionist/calls/${callId}/end`]: () =>
    json({ summary: "A short chat about websites.", lead: null }),
  ...overrides,
});

const setup = (routes: Record<string, Route> = callRoutes()) => {
  const fetch = fakeApi(routes);
  vi.stubGlobal("fetch", fetch);
  const onSentence = vi.fn();
  const onReplyComplete = vi.fn();
  const hook = renderHook(() =>
    useReceptionistCall({ onSentence, onReplyComplete }),
  );
  return { fetch, onSentence, onReplyComplete, ...hook };
};

beforeEach(() => {
  vi.clearAllMocks();
});

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("useReceptionistCall", () => {
  it("starts a call with the greeting and speaks it", async () => {
    const { result, onSentence, onReplyComplete } = setup();

    await act(() => result.current.start());

    expect(result.current.phase).toBe("active");
    expect(result.current.transcript).toEqual([
      { role: "receptionist", text: greeting },
    ]);
    expect(onSentence).toHaveBeenCalledWith(greeting);
    expect(onReplyComplete).toHaveBeenCalledWith({ callEnded: false });
  });

  it("sends only the utterance and streams the reply into the transcript", async () => {
    const { result, fetch, onSentence } = setup();
    await act(() => result.current.start());

    await act(() => result.current.send(" Do you build websites? "));

    expect(fetch).toHaveBeenLastCalledWith(
      `/api/receptionist/calls/${callId}/turns`,
      expect.objectContaining({
        method: "POST",
        body: JSON.stringify({ utterance: "Do you build websites?" }),
      }),
    );
    expect(result.current.transcript).toEqual([
      { role: "receptionist", text: greeting },
      { role: "caller", text: "Do you build websites?" },
      { role: "receptionist", text: "We build websites. And apps too" },
    ]);
    expect(onSentence.mock.calls.slice(1)).toEqual([
      ["We build websites."],
      ["And apps too"],
    ]);
    expect(result.current.isReplying).toBe(false);
  });

  it("hangs up and shows the summary", async () => {
    const { result } = setup();
    await act(() => result.current.start());

    await act(() => result.current.hangUp());

    expect(result.current.phase).toBe("ended");
    expect(result.current.endedCall).toEqual({
      summary: "A short chat about websites.",
      lead: null,
    });
  });

  it("hangs up by itself when the receptionist ends the call", async () => {
    const { result, onReplyComplete } = setup(
      callRoutes({
        [`/api/receptionist/calls/${callId}/turns`]: () =>
          ndjson([
            { type: "text", text: "Goodbye!" },
            { type: "done", callEnded: true },
          ]),
      }),
    );
    await act(() => result.current.start());

    await act(() => result.current.send("Bye."));

    expect(onReplyComplete).toHaveBeenLastCalledWith({ callEnded: true });
    expect(result.current.phase).toBe("ended");
  });

  it("ends the call when it has reached its limit", async () => {
    const { result } = setup(
      callRoutes({
        [`/api/receptionist/calls/${callId}/turns`]: () =>
          json(
            { error: "This demo call has reached its time or turn limit." },
            409,
          ),
      }),
    );
    await act(() => result.current.start());

    await act(() => result.current.send("One more question."));

    expect(result.current.notice).toBe(
      "This demo call has reached its time or turn limit.",
    );
    expect(result.current.phase).toBe("ended");
  });

  it("shows the server's message when a call can't start", async () => {
    const { result } = setup(
      callRoutes({
        "/api/receptionist/calls": () =>
          json({ error: "Too many demo calls from this client." }, 429),
      }),
    );

    await act(() => result.current.start());

    expect(result.current.phase).toBe("idle");
    expect(result.current.notice).toBe("Too many demo calls from this client.");
  });

  it("keeps the call going when a turn fails", async () => {
    const { result } = setup(
      callRoutes({
        [`/api/receptionist/calls/${callId}/turns`]: () => {
          throw new TypeError("Failed to fetch");
        },
      }),
    );
    await act(() => result.current.start());

    await act(() => result.current.send("Hello?"));

    expect(result.current.phase).toBe("active");
    expect(result.current.notice).toBe(callNotices.turnFailed);
  });

  it("ignores a second message while a reply is still coming", async () => {
    const { result, fetch } = setup();
    await act(() => result.current.start());

    await act(async () => {
      const first = result.current.send("First.");
      void result.current.send("Second.");
      await first;
    });

    await waitFor(() => expect(result.current.isReplying).toBe(false));
    expect(
      fetch.mock.calls.filter(([url]) => url.endsWith("/turns")),
    ).toHaveLength(1);
  });

  it("starts over after a call has ended", async () => {
    const { result } = setup();
    await act(() => result.current.start());
    await act(() => result.current.hangUp());

    act(() => result.current.reset());

    expect(result.current.phase).toBe("idle");
    expect(result.current.transcript).toEqual([]);
    expect(result.current.endedCall).toBeNull();
  });
});
