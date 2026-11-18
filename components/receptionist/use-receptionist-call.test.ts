import { act, renderHook, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  demoChatApi,
  useReceptionistCall,
} from "@/components/receptionist/use-receptionist-call";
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

// A reply stream the test writes to, to act while a reply is coming.
const openReply = () => {
  const encoder = new TextEncoder();
  let controller: ReadableStreamDefaultController<Uint8Array> | undefined;
  const body = new ReadableStream<Uint8Array>({
    start: (streamController) => {
      controller = streamController;
    },
  });
  const write = (event: unknown) =>
    controller?.enqueue(encoder.encode(`${JSON.stringify(event)}\n`));
  const close = () => controller?.close();
  return { response: () => new Response(body), write, close };
};

type Route = (body: unknown) => Response | Promise<Response>;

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

  it("waits for a reply in flight before hanging up, and drops the rest of it", async () => {
    const reply = openReply();
    const { result, fetch, onSentence, onReplyComplete } = setup(
      callRoutes({
        [`/api/receptionist/calls/${callId}/turns`]: reply.response,
      }),
    );
    await act(() => result.current.start());
    let sending: Promise<void> = Promise.resolve();
    act(() => {
      sending = result.current.send("Do you build websites?");
    });
    reply.write({ type: "text", text: "We build websites. " });
    await waitFor(() =>
      expect(onSentence).toHaveBeenLastCalledWith("We build websites."),
    );

    let hangingUp: Promise<void> = Promise.resolve();
    act(() => {
      hangingUp = result.current.hangUp();
    });
    reply.write({ type: "text", text: "And apps too." });
    reply.write({ type: "done", callEnded: false });
    expect(fetch.mock.calls.some(([url]) => url.endsWith("/end"))).toBe(false);
    reply.close();
    await act(async () => {
      await sending;
      await hangingUp;
    });

    expect(onSentence).not.toHaveBeenCalledWith("And apps too.");
    // Only the greeting's completion; the cut-off reply must not reopen the mic.
    expect(onReplyComplete).toHaveBeenCalledTimes(1);
    expect(fetch.mock.calls.at(-1)?.[0]).toBe(
      `/api/receptionist/calls/${callId}/end`,
    );
    expect(result.current.phase).toBe("ended");
    expect(result.current.endedCall?.summary).toBe(
      "A short chat about websites.",
    );
  });

  it("stops speaking and won't reopen the mic once the panel unmounts mid-reply", async () => {
    const reply = openReply();
    const { result, onSentence, onReplyComplete, unmount } = setup(
      callRoutes({
        [`/api/receptionist/calls/${callId}/turns`]: reply.response,
      }),
    );
    await act(() => result.current.start());
    let sending: Promise<void> = Promise.resolve();
    act(() => {
      sending = result.current.send("Do you build websites?");
    });
    reply.write({ type: "text", text: "We build websites. " });
    await waitFor(() =>
      expect(onSentence).toHaveBeenLastCalledWith("We build websites."),
    );

    unmount();
    reply.write({ type: "text", text: "And apps too." });
    reply.write({ type: "done", callEnded: false });
    reply.close();
    await sending;

    expect(onSentence).not.toHaveBeenCalledWith("And apps too.");
    // Only the greeting's completion.
    expect(onReplyComplete).toHaveBeenCalledTimes(1);
  });

  it("drops a call that connects after the panel unmounted", async () => {
    let connect: (response: Response) => void = () => undefined;
    const { result, onSentence, onReplyComplete, unmount } = setup(
      callRoutes({
        "/api/receptionist/calls": () =>
          new Promise<Response>((resolve) => {
            connect = resolve;
          }),
      }),
    );
    let starting: Promise<void> = Promise.resolve();
    act(() => {
      starting = result.current.start();
    });

    unmount();
    connect(json({ callId, greeting }, 201));
    await starting;

    expect(onSentence).not.toHaveBeenCalled();
    expect(onReplyComplete).not.toHaveBeenCalled();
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

  it("runs a demo chat on the chat routes with the link token in every body", async () => {
    const token = "t".repeat(43);
    const fetch = fakeApi({
      "/api/receptionist/chats": () => json({ callId, greeting }, 201),
      [`/api/receptionist/chats/${callId}/turns`]: () =>
        ndjson([
          { type: "text", text: "We build websites." },
          { type: "done", callEnded: false },
        ]),
      [`/api/receptionist/chats/${callId}/end`]: () =>
        json({ summary: "A short chat about websites.", lead: null }),
    });
    vi.stubGlobal("fetch", fetch);
    const { result } = renderHook(() =>
      useReceptionistCall({ api: demoChatApi(token) }),
    );

    await act(() => result.current.start());
    await act(() => result.current.send("What do you build?"));
    await act(() => result.current.hangUp());

    const bodies = fetch.mock.calls.map(([url, init]) => [
      url,
      JSON.parse(String(init?.body)),
    ]);
    expect(bodies).toEqual([
      ["/api/receptionist/chats", { token }],
      [
        `/api/receptionist/chats/${callId}/turns`,
        { utterance: "What do you build?", token },
      ],
      [`/api/receptionist/chats/${callId}/end`, { token }],
    ]);
    expect(result.current.endedCall?.summary).toBe(
      "A short chat about websites.",
    );
  });

  it("sends an empty body on a signed-in demo chat", async () => {
    const fetch = fakeApi({
      "/api/receptionist/chats": () => json({ callId, greeting }, 201),
    });
    vi.stubGlobal("fetch", fetch);
    const { result } = renderHook(() =>
      useReceptionistCall({ api: demoChatApi() }),
    );

    await act(() => result.current.start());

    expect(fetch).toHaveBeenCalledWith(
      "/api/receptionist/chats",
      expect.objectContaining({ body: "{}" }),
    );
  });
});
