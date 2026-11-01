export type ChatMessage = {
  sender: "customer" | "assistant";
  text: string;
};

export type AiAssistantContent = {
  eyebrow: string;
  heading: string;
  description: string;
  capabilities: readonly string[];
  conversation: readonly ChatMessage[];
};

export const aiAssistant = {
  eyebrow: "AI assistants",
  heading: "Never miss a call or a customer again.",
  description:
    "We add voice and chat assistants to the platforms we build. They answer questions in your voice, capture leads, book jobs into your calendar and hand off to a human when it matters.",
  capabilities: [
    "24/7 phone answering and call routing",
    "Website chat trained on your services and FAQs",
    "Booking, CRM and SMS follow-up by API",
  ],
  conversation: [
    { sender: "customer", text: "Hi! Do you do panel upgrades this week?" },
    {
      sender: "assistant",
      text: "We do. I have Thursday at 9am or Friday at 1pm open. Which works?",
    },
    { sender: "customer", text: "Thursday please." },
    {
      sender: "assistant",
      text: "Booked. You'll get a text confirmation shortly.",
    },
  ],
} as const satisfies AiAssistantContent;
