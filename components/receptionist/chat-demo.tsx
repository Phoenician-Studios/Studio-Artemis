"use client";

import {
  ArrowPathIcon,
  ChatBubbleLeftRightIcon,
  XMarkIcon,
} from "@heroicons/react/24/outline";
import { useRouter } from "next/navigation";
import { useEffect, useRef } from "react";
import { LogoMark } from "@/components/brand/logo-mark";
import { CallStatus } from "@/components/receptionist/call-status";
import { CallSummaryCard } from "@/components/receptionist/call-summary-card";
import { LiveTranscript } from "@/components/receptionist/live-transcript";
import { TypedTurnForm } from "@/components/receptionist/typed-turn-form";
import {
  demoChatApi,
  useReceptionistCall,
  type CallPhase,
} from "@/components/receptionist/use-receptionist-call";
import { Button } from "@/components/ui/button";
import { chatDemo, type ChatDemoStatus } from "@/lib/content/demo-access";
import type { VoiceCallStatus } from "@/lib/content/receptionist-demo";

type ChatDemoProps = {
  // Decided on the server: false while no Anthropic key is configured.
  available: boolean;
  hasMinutesLeft: boolean;
  // A private demo link's token; absent on the portal, where the session is
  // the credential.
  token?: string;
};

const chatStatusOf = (
  phase: CallPhase,
  isReplying: boolean,
): ChatDemoStatus => {
  if (phase === "active") return isReplying ? "replying" : "waiting";
  return phase;
};

// The status dot pulses while the receptionist is writing.
const dotStatus: Record<ChatDemoStatus, VoiceCallStatus> = {
  idle: "idle",
  connecting: "connecting",
  waiting: "waiting",
  replying: "thinking",
  ending: "ending",
  ended: "ended",
};

const ChatHeader = ({ status }: { status: ChatDemoStatus }) => (
  <div className="flex items-center gap-3 border-b border-border bg-card px-4 py-3">
    <span className="flex size-9 shrink-0 items-center justify-center rounded-full bg-primary text-primary-foreground">
      <LogoMark className="size-5" />
    </span>
    <div className="flex min-w-0 flex-col">
      <p className="font-heading font-bold">{chatDemo.title}</p>
      <CallStatus
        status={dotStatus[status]}
        label={chatDemo.statusLabels[status]}
      />
    </div>
  </div>
);

type ChatWindowProps = Omit<ChatDemoProps, "available">;

// Stays mounted when a refresh shows the minutes ran out, so the last chat
// and its summary stay on screen; only starting another is blocked.
const ChatWindow = ({ hasMinutesLeft, token }: ChatWindowProps) => {
  const router = useRouter();
  const chat = useReceptionistCall({ api: demoChatApi(token) });
  const transcriptRef = useRef<HTMLDivElement>(null);
  const status = chatStatusOf(chat.phase, chat.isReplying);
  const isInChat = chat.phase === "active" || chat.phase === "ending";
  const canStart =
    hasMinutesLeft && (chat.phase === "idle" || chat.phase === "connecting");

  useEffect(() => {
    const transcript = transcriptRef.current;
    if (transcript) transcript.scrollTop = transcript.scrollHeight;
  }, [chat.transcript]);

  // The hub's minutes left come from the server; a finished chat changed them.
  useEffect(() => {
    if (chat.phase === "ended") router.refresh();
  }, [chat.phase, router]);

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-col overflow-hidden rounded-2xl border border-border bg-background">
        <ChatHeader status={status} />
        <div className="flex min-h-64 flex-col gap-4 p-4">
          {chat.transcript.length > 0 ? (
            <LiveTranscript
              ref={transcriptRef}
              label={chatDemo.transcriptLabel}
              entries={chat.transcript}
              // Scrollable, so it must be reachable by keyboard.
              tabIndex={0}
              className="max-h-80 overflow-y-auto rounded-xl outline-none focus-visible:ring-3 focus-visible:ring-ring/50"
            />
          ) : (
            <p className="text-muted-foreground">{chatDemo.intro}</p>
          )}
          {chat.notice && (
            <p aria-live="polite" className="text-sm text-muted-foreground">
              {chat.notice}
            </p>
          )}
        </div>
        {isInChat && (
          <div className="border-t border-border bg-card p-4">
            <TypedTurnForm
              disabled={chat.phase !== "active" || chat.isReplying}
              onSend={(message) => void chat.send(message)}
            />
          </div>
        )}
      </div>

      {chat.endedCall && (
        <CallSummaryCard
          title={chatDemo.summaryTitle}
          endedCall={chat.endedCall}
        />
      )}

      <div className="flex flex-wrap items-center gap-3">
        {canStart && (
          <Button
            onClick={() => void chat.start()}
            disabled={chat.phase === "connecting"}
          >
            <ChatBubbleLeftRightIcon aria-hidden="true" />
            {chatDemo.start}
          </Button>
        )}
        {isInChat && (
          <Button
            variant="outline"
            onClick={() => void chat.hangUp()}
            disabled={chat.phase === "ending"}
          >
            <XMarkIcon aria-hidden="true" />
            {chatDemo.end}
          </Button>
        )}
        {chat.phase === "ended" && (
          <Button variant="outline" onClick={chat.reset}>
            <ArrowPathIcon aria-hidden="true" />
            {chatDemo.again}
          </Button>
        )}
      </div>

      {chat.phase === "idle" && (
        <p className="text-sm text-subtle-foreground">
          {hasMinutesLeft ? chatDemo.privacyNote : chatDemo.noMinutes}
        </p>
      )}
    </div>
  );
};

/** The gated text chat with the receptionist, styled as a website widget. */
export const ChatDemo = ({ available, ...props }: ChatDemoProps) =>
  available ? (
    <ChatWindow {...props} />
  ) : (
    <p className="text-muted-foreground">{chatDemo.comingSoon}</p>
  );
