import type { Payment, ProjectRequest } from "@/lib/types/models";

// A guest's request (no account) and a deposit requested from it, for unit
// tests that need realistic records.
export const buildProjectRequest = (
  overrides: Partial<ProjectRequest> = {},
): ProjectRequest => ({
  id: "request-1",
  uid: null,
  name: "Grace Hopper",
  email: "grace@example.com",
  company: "Navy",
  problem: "We need a new booking site.",
  services: ["web-app"],
  budget: "10k-25k",
  timeline: "1-3-months",
  status: "new",
  createdAt: new Date("2026-10-01T15:00:00.000Z"),
  ...overrides,
});

export const buildRequestPayment = (
  overrides: Partial<Payment> = {},
): Payment => ({
  id: "cs_1",
  uid: null,
  projectRequestId: "request-1",
  checkoutSessionId: "cs_1",
  invoiceId: null,
  paymentIntentId: null,
  amount: 237500,
  currency: "usd",
  description: "Project deposit (50%)",
  status: "pending",
  createdAt: new Date("2026-10-02T15:00:00.000Z"),
  source: "stripe",
  ...overrides,
});
