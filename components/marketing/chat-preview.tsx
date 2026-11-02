import type { ChatMessage } from "@/lib/content/ai-assistant";
import { Card } from "@/components/ui/card";
import { cn } from "@/lib/utils";

type ChatPreviewProps = {
  messages: readonly ChatMessage[];
};

const bubbleClassName: Record<ChatMessage["sender"], string> = {
  customer: "self-start rounded-bl-[4px] bg-secondary",
  assistant: "self-end rounded-br-[4px] bg-primary text-primary-foreground",
};

export const ChatPreview = ({ messages }: ChatPreviewProps) => (
  <Card className="p-5 sm:p-7">
    <ol
      aria-label="Example conversation"
      className="flex flex-col gap-3.5 text-[15px]"
    >
      {messages.map((message, index) => (
        <li
          // Static, ordered script, so the position is a stable key.
          key={index}
          className={cn(
            "max-w-[80%] rounded-[14px] px-4 py-3",
            bubbleClassName[message.sender],
          )}
        >
          {message.text}
        </li>
      ))}
    </ol>
  </Card>
);
