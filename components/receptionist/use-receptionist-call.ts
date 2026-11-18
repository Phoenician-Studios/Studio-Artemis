import { useCallback, useEffect, useRef, useState } from "react";
import { useLatestRef } from "@/components/receptionist/use-latest-ref";
import { callNotices } from "@/lib/content/receptionist-demo";
import { takeCompleteSentences } from "@/lib/receptionist/sentences";
import { readTurnEvents } from "@/lib/receptionist/turn-events";
import {
  apiRoutes,
  demoChatEndHref,
  demoChatTurnsHref,
  receptionistCallEndHref,
  receptionistCallTurnsHref,
} from "@/lib/routes";
import type { TurnOutcome } from "@/lib/services/receptionist-service";
import type { EndedCall, TranscriptRole } from "@/lib/types/models";
import {
  endedCallSchema,
  startedCallSchema,
} from "@/lib/validation/receptionist";

export type CallPhase = "idle" | "connecting" | "active" | "ending" | "ended";

export type LiveTranscriptEntry = { role: TranscriptRole; text: string };

export type ReplyOutcome = TurnOutcome;

// Where a call's requests go, and the credential each one carries.
export type CallApi = {
  start: string;
  turns: (callId: string) => string;
  end: (callId: string) => string;
  credential?: { token?: string };
};

// The public browser call: no credential, the call id is all it holds.
export const browserCallApi: CallApi = {
  start: apiRoutes.receptionistCalls,
  turns: receptionistCallTurnsHref,
  end: receptionistCallEndHref,
};

// The gated chat demo. A private link's token rides in every body, never the
// URL; without one the session cookie identifies the account.
export const demoChatApi = (token?: string): CallApi => ({
  start: apiRoutes.demoChats,
  turns: demoChatTurnsHref,
  end: demoChatEndHref,
  credential: token === undefined ? {} : { token },
});

type ReceptionistCallOptions = {
  api?: CallApi;
  // Each finished sentence of a reply, as soon as it arrives, for speaking.
  onSentence?: (sentence: string) => void;
  onReplyComplete?: (outcome: ReplyOutcome) => void;
};

const postJson = (url: string, body?: unknown) =>
  fetch(url, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    ...(body !== undefined && { body: JSON.stringify(body) }),
  });

// Rate limits and call limits come with a message worth showing as is.
const errorMessageOf = async (response: Response, fallback: string) => {
  try {
    const body: unknown = await response.json();
    return typeof body === "object" &&
      body !== null &&
      "error" in body &&
      typeof body.error === "string"
      ? body.error
      : fallback;
  } catch {
    return fallback;
  }
};

const appendText = (
  transcript: LiveTranscriptEntry[],
  text: string,
  startsReply: boolean,
): LiveTranscriptEntry[] => {
  const last = transcript.at(-1);
  if (startsReply || !last) {
    return [...transcript, { role: "receptionist", text }];
  }
  return [...transcript.slice(0, -1), { ...last, text: last.text + text }];
};

/** Runs one call or chat: start, streamed turns, hang up and summary. */
export const useReceptionistCall = (options: ReceptionistCallOptions = {}) => {
  const [phase, setPhase] = useState<CallPhase>("idle");
  const [transcript, setTranscript] = useState<LiveTranscriptEntry[]>([]);
  const [isReplying, setIsReplying] = useState(false);
  const [endedCall, setEndedCall] = useState<EndedCall | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const callIdRef = useRef<string | null>(null);
  const isBusyRef = useRef(false);
  const pendingReplyRef = useRef<Promise<ReplyOutcome> | null>(null);
  const optionsRef = useLatestRef(options);
  const isMountedRef = useRef(false);

  // Leaving the page must not let a call still connecting, or a reply still
  // streaming, speak or reopen the mic after the panel is gone.
  useEffect(() => {
    isMountedRef.current = true;
    return () => {
      isMountedRef.current = false;
      callIdRef.current = null;
    };
  }, []);

  // Read through the ref, so a caller may build the api object every render.
  const post = useCallback(
    (url: (api: CallApi) => string, fields?: Record<string, string>) => {
      const api = optionsRef.current.api ?? browserCallApi;
      const body = api.credential && { ...fields, ...api.credential };
      return postJson(url(api), body ?? fields);
    },
    [optionsRef],
  );

  const speak = useCallback(
    (sentence: string) => optionsRef.current.onSentence?.(sentence),
    [optionsRef],
  );

  const start = useCallback(async () => {
    if (isBusyRef.current || callIdRef.current) return;
    isBusyRef.current = true;
    setPhase("connecting");
    setTranscript([]);
    setEndedCall(null);
    setNotice(null);

    try {
      const response = await post((api) => api.start);
      if (!response.ok) {
        setNotice(await errorMessageOf(response, callNotices.startFailed));
        setPhase("idle");
        return;
      }
      const { callId, greeting } = startedCallSchema.parse(
        await response.json(),
      );
      if (!isMountedRef.current) return;
      callIdRef.current = callId;
      setTranscript([{ role: "receptionist", text: greeting }]);
      setPhase("active");
      speak(greeting);
      optionsRef.current.onReplyComplete?.({ callEnded: false });
    } catch {
      setNotice(callNotices.startFailed);
      setPhase("idle");
    } finally {
      isBusyRef.current = false;
    }
  }, [optionsRef, post, speak]);

  const hangUp = useCallback(async () => {
    const callId = callIdRef.current;
    if (!callId) return;
    callIdRef.current = null;
    setPhase("ending");
    // The server saves a reply in flight even after a hang-up; waiting for it
    // lets the summary include that turn.
    await pendingReplyRef.current;

    try {
      const response = await post((api) => api.end(callId));
      if (response.ok) {
        setEndedCall(endedCallSchema.parse(await response.json()));
      } else {
        setNotice(callNotices.endFailed);
      }
    } catch {
      setNotice(callNotices.endFailed);
    }
    setPhase("ended");
  }, [post]);

  // Shows and speaks the reply as it streams, until the caller hangs up;
  // resolves with how it ended.
  const readReply = useCallback(
    async (
      body: ReadableStream<Uint8Array>,
      isCallLive: () => boolean,
    ): Promise<ReplyOutcome> => {
      let unspoken = "";
      let startsReply = true;
      let callEnded = false;

      await readTurnEvents(body, (event) => {
        if (!isCallLive()) return;
        switch (event.type) {
          case "text": {
            const isFirst = startsReply;
            setTranscript((current) =>
              appendText(current, event.text, isFirst),
            );
            startsReply = false;
            const { sentences, rest } = takeCompleteSentences(
              unspoken + event.text,
            );
            sentences.forEach(speak);
            unspoken = rest;
            break;
          }
          case "done":
            callEnded = event.callEnded;
            break;
          case "error":
            setNotice(event.message);
            break;
        }
      });

      if (isCallLive() && unspoken.trim()) speak(unspoken.trim());
      return { callEnded };
    },
    [speak],
  );

  const requestReply = useCallback(
    async (callId: string, utterance: string): Promise<ReplyOutcome> => {
      const isCallLive = () => callIdRef.current === callId;
      try {
        const response = await post((api) => api.turns(callId), {
          utterance,
        });
        if (response.ok && response.body) {
          return await readReply(response.body, isCallLive);
        }
        if (isCallLive()) {
          setNotice(await errorMessageOf(response, callNotices.turnFailed));
        }
        // A call past its limits can't take another turn, so it ends here.
        return { callEnded: response.status === 409 };
      } catch {
        if (isCallLive()) setNotice(callNotices.turnFailed);
        return { callEnded: false };
      } finally {
        isBusyRef.current = false;
        setIsReplying(false);
      }
    },
    [post, readReply],
  );

  const send = useCallback(
    async (utterance: string) => {
      const text = utterance.trim();
      const callId = callIdRef.current;
      if (!text || !callId || isBusyRef.current) return;

      isBusyRef.current = true;
      setIsReplying(true);
      setNotice(null);
      setTranscript((current) => [...current, { role: "caller", text }]);

      const reply = requestReply(callId, text);
      pendingReplyRef.current = reply;
      const outcome = await reply;
      pendingReplyRef.current = null;

      // After a hang-up the reply is moot; acting on it could reopen the mic.
      if (callIdRef.current !== callId) return;
      optionsRef.current.onReplyComplete?.(outcome);
      if (outcome.callEnded) await hangUp();
    },
    [hangUp, optionsRef, requestReply],
  );

  const reset = useCallback(() => {
    if (callIdRef.current) return;
    setPhase("idle");
    setTranscript([]);
    setEndedCall(null);
    setNotice(null);
  }, []);

  return {
    phase,
    transcript,
    isReplying,
    endedCall,
    notice,
    setNotice,
    start,
    send,
    hangUp,
    reset,
  };
};
