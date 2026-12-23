import { CheckCircleIcon } from "@heroicons/react/24/outline";
import { ChatBubble } from "@/components/chat/chat-bubble";
import {
  type ExampleProps,
  exampleBusiness,
} from "@/components/marketing/examples/example-business";
import { ExampleFrame } from "@/components/marketing/examples/example-frame";
import type { ChatMessage } from "@/lib/content/ai-assistant";

const speakerName: Record<ChatMessage["sender"], string> = {
  assistant: "Receptionist",
  customer: "Caller",
};

const call: readonly ChatMessage[] = [
  {
    sender: "assistant",
    text: `Thanks for calling ${exampleBusiness.name}. This is the AI receptionist. How can I help?`,
  },
  {
    sender: "customer",
    text: "My water heater is leaking. Can somebody come out?",
  },
  {
    sender: "assistant",
    text: "I am sorry to hear that. We do repair water heaters. I have tomorrow at 8 or 11 in the morning. Which is better?",
  },
  { sender: "customer", text: "Eight, please." },
  {
    sender: "assistant",
    text: "You are booked for 8 AM. Can I get your name and the address?",
  },
];

export const ReceptionistCallExample = ({ className }: ExampleProps) => (
  <ExampleFrame title="A call at 9:42 PM" className={className}>
    <ol
      aria-label="Example call"
      className="flex flex-col gap-3 text-[15px] leading-normal"
    >
      {call.map(({ sender, text }) => (
        <ChatBubble key={text} sender={sender}>
          <span className="block text-[13px] font-semibold">
            {speakerName[sender]}
          </span>
          {text}
        </ChatBubble>
      ))}
    </ol>
    <p className="flex items-start gap-2.5 rounded-md border border-primary px-4 py-3 text-[15px] leading-normal">
      <CheckCircleIcon
        aria-hidden="true"
        className="mt-0.5 size-[18px] shrink-0 text-primary"
      />
      <span>
        <strong>Job booked.</strong> Tomorrow, 8 AM. The details were sent to
        the owner.
      </span>
    </p>
  </ExampleFrame>
);
