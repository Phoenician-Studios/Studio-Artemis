import type { Payment, ProjectRequest, Subscription } from "@/lib/types/models";

// Shared fixture records for portal unit and component tests.

export const aProjectRequest = (
  overrides: Partial<ProjectRequest> = {},
): ProjectRequest => ({
  id: "req_1",
  uid: "ada",
  services: ["website", "ai-assistant"],
  budget: "10k-25k",
  timeline: "1-3-months",
  name: "Ada Lovelace",
  email: "ada@example.com",
  company: "Analytical Engines",
  website: "https://engines.example.com",
  problem: "Our booking form loses leads after hours.",
  status: "new",
  createdAt: new Date("2026-10-20T15:00:00.000Z"),
  ...overrides,
});

export const aPayment = (overrides: Partial<Payment> = {}): Payment => ({
  id: "cs_1",
  uid: "ada",
  checkoutSessionId: "cs_1",
  invoiceId: null,
  paymentIntentId: "pi_1",
  amount: 250000,
  currency: "usd",
  description: "Project deposit",
  status: "paid",
  createdAt: new Date("2026-10-22T15:00:00.000Z"),
  ...overrides,
});

export const aSubscription = (
  overrides: Partial<Subscription> = {},
): Subscription => ({
  id: "sub_1",
  uid: "ada",
  stripeSubscriptionId: "sub_1",
  plan: "care_pro",
  status: "active",
  currentPeriodEnd: new Date("2026-12-01T00:00:00.000Z"),
  lastEventAt: new Date("2026-11-01T00:00:00.000Z"),
  ...overrides,
});
