import type {
  CallLead,
  ReceptionistCallStatus,
  ReceptionistChannel,
} from "@/lib/types/models";

export const receptionistDemo = {
  eyebrow: "Live demo",
  heading: "Call our AI receptionist",
  description:
    "Talk to the assistant that answers for Studio Artemis. Ask what we build, book a discovery call or leave your details, the same way your customers would with yours.",
  panelTitle: "Studio Artemis receptionist",
  comingSoon:
    "The live demo is almost ready. In the meantime, start a project and we'll show you a receptionist built for your business.",
  privacyNote:
    "Calls are transcribed and saved so our team can follow up. Please don't share anything sensitive.",
  microphoneNote:
    "Your browser will ask to use the microphone. No microphone? You can type instead.",
} as const;

export type VoiceCallStatus =
  | "idle"
  | "connecting"
  | "listening"
  | "thinking"
  | "speaking"
  | "waiting"
  | "ending"
  | "ended";

export const voiceCallStatusLabels: Record<VoiceCallStatus, string> = {
  idle: "Ready when you are",
  connecting: "Connecting…",
  listening: "Listening…",
  thinking: "Thinking…",
  speaking: "Speaking…",
  waiting: "Your turn. Press Talk to speak.",
  ending: "Wrapping up the call…",
  ended: "Call ended",
};

// Shown instead of "waiting" when the caller types rather than talks.
export const typingTurnLabel = "Your turn. Type a message.";

export const callNotices = {
  startFailed: "We couldn't connect the call. Please try again.",
  turnFailed: "That didn't go through. Please say it again.",
  endFailed: "The call ended, but its summary didn't load.",
  microphoneBlocked:
    "The microphone is blocked, so type your messages instead.",
  microphoneMissing:
    "We couldn't find a working microphone, so type your messages instead.",
  notHeard: "Sorry, I didn't catch that. Press Talk and try again.",
} as const;

const leadKindLabels: Record<CallLead["kind"], string> = {
  lead: "Details saved for follow-up",
  booking: "Discovery call requested",
};

export const leadKindLabel = (kind: CallLead["kind"]) => leadKindLabels[kind];

const callStatusLabels: Record<ReceptionistCallStatus, string> = {
  active: "In progress",
  ended: "Ended",
};

export const callStatusLabel = (status: ReceptionistCallStatus) =>
  callStatusLabels[status];

const channelLabels: Record<ReceptionistChannel, string> = {
  browser: "Browser call",
  phone: "Phone call",
  chat: "Chat",
};

export const channelLabel = (channel: ReceptionistChannel) =>
  channelLabels[channel];

// Shown in the admin for a caller who left no name.
export const anonymousCallerName = "Anonymous caller";
