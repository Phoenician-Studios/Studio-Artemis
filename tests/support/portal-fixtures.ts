import type {
  Payment,
  PaymentRequest,
  ProjectRequest,
  Subscription,
  SubscriptionRequest,
  WorkItem,
} from "@/lib/types/models";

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
  source: "stripe",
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

export const aPaymentRequest = (
  overrides: Partial<PaymentRequest> = {},
): PaymentRequest => ({
  id: "pr_1",
  uid: "ada",
  items: [
    { description: "Homepage design", amount: 120000 },
    { description: "Booking integration", amount: 80000 },
  ],
  amount: 200000,
  currency: "usd",
  status: "open",
  createdAt: new Date("2026-10-25T15:00:00.000Z"),
  source: "stripe",
  ...overrides,
});

export const aSubscriptionRequest = (
  overrides: Partial<SubscriptionRequest> = {},
): SubscriptionRequest => ({
  id: "sr_1",
  uid: "ada",
  planName: "Website care",
  monthlyAmount: 4900,
  currency: "usd",
  status: "open",
  createdAt: new Date("2026-10-26T15:00:00.000Z"),
  source: "stripe",
  ...overrides,
});

export const aWorkItem = (overrides: Partial<WorkItem> = {}): WorkItem => ({
  id: "wi_1",
  uid: "ada",
  order: 1,
  priority: "quick_win",
  kind: "content",
  status: "to_do",
  where: "Home + Services",
  change: "Swap the hero photo for the new crew shot.",
  doneWhen: "New photo shows on phones.",
  source: "portal",
  createdBy: "ada",
  createdAt: new Date("2026-12-01T15:00:00.000Z"),
  updatedAt: new Date("2026-12-01T15:00:00.000Z"),
  ...overrides,
});
