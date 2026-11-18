import type { DemoAccessRequest, DemoGrant } from "@/lib/types/models";

export const buildDemoAccessRequest = (
  overrides: Partial<DemoAccessRequest> = {},
): DemoAccessRequest => ({
  id: "request-1",
  name: "Grace Hopper",
  email: "grace@example.com",
  company: "Hopper Logistics",
  channels: ["phone", "chat"],
  note: "We get most calls after hours.",
  status: "pending",
  createdAt: new Date("2026-11-18T10:00:00.000Z"),
  ...overrides,
});

export const buildDemoGrant = (
  overrides: Partial<DemoGrant> = {},
): DemoGrant => ({
  id: "grant-1",
  requestId: "request-1",
  channels: ["chat"],
  mode: "account",
  uid: "grace-uid",
  expiresAt: new Date("2026-11-25T10:00:00.000Z"),
  minutesBudget: 30,
  minutesUsed: 0,
  createdAt: new Date("2026-11-18T10:00:00.000Z"),
  ...overrides,
});
