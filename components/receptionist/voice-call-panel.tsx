"use client";

import {
  ArrowPathIcon,
  MicrophoneIcon,
  PencilSquareIcon,
  PhoneIcon,
  PhoneXMarkIcon,
} from "@heroicons/react/24/outline";
import { useEffect, useRef, type ReactNode } from "react";
import { CallStatus } from "@/components/receptionist/call-status";
import { CallSummaryCard } from "@/components/receptionist/call-summary-card";
import { LiveTranscript } from "@/components/receptionist/live-transcript";
import { TypedTurnForm } from "@/components/receptionist/typed-turn-form";
import { useVoiceCall } from "@/components/receptionist/use-voice-call";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import {
  receptionistDemo,
  typingTurnLabel,
  voiceCallStatusLabels,
} from "@/lib/content/receptionist-demo";

type VoiceCallPanelProps = {
  // Decided on the server: false while no Anthropic key is configured.
  available: boolean;
};

const PanelFrame = ({ children }: { children: ReactNode }) => (
  <div className="flex min-w-0 flex-col gap-5 rounded-2xl border border-border bg-card p-5 sm:p-7">
    {children}
  </div>
);

const PanelTitle = () => (
  <h3 className="font-heading text-xl font-bold">
    {receptionistDemo.panelTitle}
  </h3>
);

const ComingSoon = () => (
  <PanelFrame>
    <PanelTitle />
    <p className="text-muted-foreground">{receptionistDemo.comingSoon}</p>
  </PanelFrame>
);

// Mirrors the idle call panel (status badge, call button, two notes) so the
// request-time panel swaps in without moving the page.
export const VoiceCallPanelSkeleton = () => (
  <PanelFrame>
    <div className="flex flex-wrap items-center justify-between gap-3">
      <PanelTitle />
      <Skeleton aria-hidden="true" className="h-5 w-24 rounded-full" />
    </div>
    <Skeleton aria-hidden="true" className="h-12 w-40 rounded-full" />
    <div aria-hidden="true" className="flex flex-col gap-1">
      <Skeleton className="h-5 w-full" />
      <Skeleton className="h-5 w-3/4" />
    </div>
  </PanelFrame>
);

const VoiceCall = () => {
  const call = useVoiceCall();
  const transcriptRef = useRef<HTMLDivElement>(null);
  const isInCall =
    call.status !== "idle" &&
    call.status !== "connecting" &&
    call.status !== "ended";

  // Keeps the newest words in view as the reply streams in.
  useEffect(() => {
    const transcript = transcriptRef.current;
    if (transcript) transcript.scrollTop = transcript.scrollHeight;
  }, [call.transcript]);

  const statusLabel =
    call.status === "waiting" && !call.canTalk
      ? typingTurnLabel
      : voiceCallStatusLabels[call.status];

  return (
    <PanelFrame>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <PanelTitle />
        <CallStatus status={call.status} label={statusLabel} />
      </div>

      {call.transcript.length > 0 && (
        <LiveTranscript
          ref={transcriptRef}
          entries={call.transcript}
          // Scrollable, so it must be reachable by keyboard.
          tabIndex={0}
          className="max-h-80 overflow-y-auto rounded-xl outline-none focus-visible:ring-3 focus-visible:ring-ring/50"
        />
      )}

      {call.notice && (
        <p aria-live="polite" className="text-sm text-muted-foreground">
          {call.notice}
        </p>
      )}

      {call.endedCall && <CallSummaryCard endedCall={call.endedCall} />}

      {isInCall && !call.canTalk && (
        <TypedTurnForm disabled={!call.canSend} onSend={call.send} />
      )}

      <div className="flex flex-wrap items-center gap-3">
        {(call.status === "idle" || call.status === "connecting") && (
          <Button
            onClick={() => void call.start()}
            disabled={call.status === "connecting"}
          >
            <PhoneIcon aria-hidden="true" />
            Start a call
          </Button>
        )}
        {isInCall && call.canTalk && (
          <Button
            variant="outline"
            onClick={call.talk}
            disabled={call.status !== "waiting"}
          >
            <MicrophoneIcon aria-hidden="true" />
            Talk
          </Button>
        )}
        {isInCall && call.canTalk && (
          <Button
            variant="outline"
            onClick={call.typeInstead}
            disabled={call.status === "ending"}
          >
            <PencilSquareIcon aria-hidden="true" />
            Type instead
          </Button>
        )}
        {isInCall && (
          <Button
            variant="destructive"
            onClick={call.hangUp}
            disabled={call.status === "ending"}
          >
            <PhoneXMarkIcon aria-hidden="true" />
            Hang up
          </Button>
        )}
        {call.status === "ended" && (
          <Button variant="outline" onClick={call.reset}>
            <ArrowPathIcon aria-hidden="true" />
            Call again
          </Button>
        )}
      </div>

      {call.status === "idle" && (
        <div className="flex flex-col gap-1 text-sm text-subtle-foreground">
          <p>{receptionistDemo.privacyNote}</p>
          <p>{receptionistDemo.microphoneNote}</p>
        </div>
      )}
    </PanelFrame>
  );
};

/** The public browser call with Studio Artemis's own AI receptionist. */
export const VoiceCallPanel = ({ available }: VoiceCallPanelProps) =>
  available ? <VoiceCall /> : <ComingSoon />;
