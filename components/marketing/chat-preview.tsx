import { ChatBubble } from "@/components/chat/chat-bubble";
import { Card } from "@/components/ui/card";
import type { ChatMessage } from "@/lib/content/ai-assistant";

type ChatPreviewProps = {
  messages: readonly ChatMessage[];
};

export const ChatPreview = ({ messages }: ChatPreviewProps) => (
  <Card className="p-5 sm:p-7">
    <ol
      aria-label="Example conversation"
      className="flex flex-col gap-3.5 text-[15px]"
    >
      {messages.map((message, index) => (
        // Static, ordered script, so the position is a stable key.
        <ChatBubble key={index} sender={message.sender}>
          {message.text}
        </ChatBubble>
      ))}
    </ol>
  </Card>
);
