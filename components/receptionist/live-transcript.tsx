import type { ComponentProps } from "react";
import { ChatBubble } from "@/components/chat/chat-bubble";
import type { ChatMessage } from "@/lib/content/ai-assistant";
import type { TranscriptRole } from "@/lib/types/models";

type LiveTranscriptProps = Omit<ComponentProps<"div">, "children"> & {
  entries: readonly { role: TranscriptRole; text: string }[];
  label?: string;
};

const senderFor: Record<TranscriptRole, ChatMessage["sender"]> = {
  caller: "customer",
  receptionist: "assistant",
};

const speakerLabel: Record<TranscriptRole, string> = {
  caller: "Caller",
  receptionist: "Receptionist",
};

/** A call's transcript as chat bubbles; new lines are announced politely. */
export const LiveTranscript = ({
  entries,
  label = "Call transcript",
  ...props
}: LiveTranscriptProps) => (
  <div role="log" aria-label={label} {...props}>
    <ol className="flex flex-col gap-3.5 text-[15px]">
      {entries.map((entry, index) => (
        // Append-only, so the position is a stable key.
        <ChatBubble key={index} sender={senderFor[entry.role]}>
          <span className="sr-only">{speakerLabel[entry.role]}: </span>
          {entry.text}
        </ChatBubble>
      ))}
    </ol>
  </div>
);
