import type { ReceptionistCall } from "@/lib/types/models";

export const buildReceptionistCall = (
  overrides: Partial<ReceptionistCall> = {},
): ReceptionistCall => ({
  id: "x".repeat(43),
  channel: "browser",
  transcript: [
    {
      role: "receptionist",
      text: "Hi, thanks for calling Studio Artemis.",
      at: new Date("2026-11-18T15:00:00.000Z"),
    },
    {
      role: "caller",
      text: "I'd like to book a call about a mobile app.",
      at: new Date("2026-11-18T15:00:10.000Z"),
    },
    {
      role: "receptionist",
      text: "Happy to. When works for you?",
      at: new Date("2026-11-18T15:00:12.000Z"),
    },
  ],
  turnCount: 1,
  lead: {
    name: "Grace Hopper",
    email: "grace@example.com",
    need: "A mobile app",
    preferredTime: "Friday morning",
    kind: "booking",
  },
  summary: "Grace wants a mobile app and asked for a call on Friday morning.",
  status: "ended",
  startedAt: new Date("2026-11-18T15:00:00.000Z"),
  endedAt: new Date("2026-11-18T15:02:00.000Z"),
  ...overrides,
});
