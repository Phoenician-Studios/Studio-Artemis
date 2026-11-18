import type { ComponentProps } from "react";
import type { ChatMessage } from "@/lib/content/ai-assistant";
import { cn } from "@/lib/utils";

type ChatBubbleProps = ComponentProps<"li"> & {
  sender: ChatMessage["sender"];
};

const senderClassName: Record<ChatMessage["sender"], string> = {
  customer: "self-start rounded-bl-[4px] bg-secondary",
  assistant: "self-end rounded-br-[4px] bg-primary text-primary-foreground",
};

/** One message in a chat or call transcript; the customer on the left. */
export const ChatBubble = ({
  sender,
  className,
  ...props
}: ChatBubbleProps) => (
  <li
    className={cn(
      "max-w-[80%] rounded-[14px] px-4 py-3 break-words",
      senderClassName[sender],
      className,
    )}
    {...props}
  />
);
