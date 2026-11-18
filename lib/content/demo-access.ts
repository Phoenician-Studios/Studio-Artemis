import { formatDate } from "@/lib/format/date";
import { demoMinutesLeft } from "@/lib/receptionist/demo-minutes";
import { siteConfig } from "@/lib/site-config";
import type {
  DemoAccessRequestStatus,
  DemoChannel,
  DemoGrant,
} from "@/lib/types/models";

export const demoRequestForm = {
  title: "Request the phone and chat demo",
  description:
    "Want to try the receptionist on a real phone number or as a text chat? Tell us where to send access and we'll unlock it for you.",
  channelsLabel: "Which demos?",
  submit: "Request access",
  submitting: "Sending…",
  success:
    "Thanks! We'll review your request and email you access, usually within a business day.",
} as const;

export const demoRequestMessages = {
  invalid: "Some answers look incomplete. Check the form and try again.",
  rateLimited:
    "You've sent several requests in a short time. Please wait a few minutes and try again.",
  failed: "We couldn't send your request. Please try again.",
} as const;

export const demoChannelOptions: readonly {
  id: DemoChannel;
  label: string;
}[] = [
  { id: "phone", label: "Phone demo" },
  { id: "chat", label: "Chat demo" },
];

const channelLabels: Record<DemoChannel, string> = {
  phone: "Phone",
  chat: "Chat",
};

export const demoChannelsLabel = (channels: readonly DemoChannel[]) =>
  channels.map((channel) => channelLabels[channel]).join(" and ");

const requestStatusLabels: Record<DemoAccessRequestStatus, string> = {
  pending: "Pending",
  granted: "Granted",
  declined: "Declined",
};

export const demoRequestStatusLabel = (status: DemoAccessRequestStatus) =>
  requestStatusLabels[status];

export type DemoGrantState = "active" | "expired" | "revoked";

export const demoGrantState = (grant: DemoGrant, at: Date): DemoGrantState => {
  if (grant.revokedAt) return "revoked";
  return grant.expiresAt.getTime() > at.getTime() ? "active" : "expired";
};

const grantStateLabels: Record<DemoGrantState, string> = {
  active: "Active",
  expired: "Expired",
  revoked: "Revoked",
};

export const demoGrantStateLabel = (state: DemoGrantState) =>
  grantStateLabels[state];

export const demoGrantModeLabel = (mode: DemoGrant["mode"]) =>
  mode === "account" ? "On their account" : "Private link";

export const demoHub = {
  title: "Your demos",
  description:
    "Try the AI receptionist the way your customers would. Your access is private to you.",
  channelsTitle: {
    chat: "Chat demo",
    phone: "Phone demo",
  } satisfies Record<DemoChannel, string>,
  phoneComingSoon:
    "The phone demo is coming in a later update. We'll email you when it's ready.",
  notIncluded: "Not included in your access. Ask us if you'd like to try it.",
  unavailableTitle: "This demo link isn't available",
  unavailable:
    "It may have expired or been switched off. Ask us for a new link and we'll send one over.",
  emptyTitle: "No demos unlocked yet",
  empty:
    "Request the phone and chat demo and we'll unlock it on your account once we've reviewed it.",
  emptyAction: "Request a demo",
} as const;

// Whole minutes, rounded down, so the hub never promises time that isn't
// there; a last fraction reads as "less than 1".
const minutesLeftLabel = (grant: DemoGrant) => {
  const left = demoMinutesLeft(grant);
  return left > 0 && left < 1 ? "less than 1" : String(Math.floor(left));
};

export const demoAccessSummary = (grant: DemoGrant) =>
  `Available until ${formatDate(grant.expiresAt)} · ${minutesLeftLabel(grant)} of ${grant.minutesBudget} minutes left`;

export type ChatDemoStatus =
  "idle" | "connecting" | "waiting" | "replying" | "ending" | "ended";

export const chatDemo = {
  title: "Studio Artemis assistant",
  intro:
    "Chat with the receptionist the way a visitor to your website would. Ask what we build, book a discovery call or leave your details.",
  privacyNote:
    "Chats are saved so our team can follow up, and the time you spend chatting counts toward your minutes.",
  comingSoon:
    "The chat demo is almost ready. We'll email you as soon as it's live.",
  noMinutes:
    "You've used all the minutes on this demo. Ask us if you'd like more time.",
  start: "Start a chat",
  end: "End chat",
  again: "New chat",
  transcriptLabel: "Chat transcript",
  summaryTitle: "Chat summary",
  statusLabels: {
    idle: "Ready when you are",
    connecting: "Connecting…",
    waiting: "Online",
    replying: "Typing…",
    ending: "Wrapping up the chat…",
    ended: "Chat ended",
  } satisfies Record<ChatDemoStatus, string>,
} as const;

type DemoInvite = { name: string; email: string; url: string; expiresAt: Date };

// Opens the owner's mail app with the link ready to send.
export const demoInviteMailtoHref = ({
  name,
  email,
  url,
  expiresAt,
}: DemoInvite) => {
  const subject = `Your ${siteConfig.name} receptionist demo`;
  const body = `Hi ${name},

Here's your private link to try the ${siteConfig.name} AI receptionist:
${url}

It works until ${formatDate(expiresAt)}. Please don't share it.

${siteConfig.name}`;
  const query = new URLSearchParams({ subject, body })
    .toString()
    .replaceAll("+", "%20");
  return `mailto:${encodeURIComponent(email)}?${query}`;
};
