import { z } from "zod";
import type {
  CatalogPlanId,
  SubscriptionPlan,
  SubscriptionStatus,
} from "@/lib/types/models";

// Plans clients can buy themselves, each with a price seeded in Stripe.
export const catalogPlanIds = [
  "care_essential",
  "care_pro",
  "ai_assistant",
  "website_monthly",
] as const;

// A plan an admin prices for one client. Its price exists only on that
// client's subscription, so it has no lookup key and can't be bought.
export const customPlanId = "custom";

export const subscriptionPlans = [...catalogPlanIds, customPlanId] as const;

// Mirrors Stripe's subscription statuses so webhook values store unchanged.
export const subscriptionStatuses = [
  "incomplete",
  "incomplete_expired",
  "trialing",
  "active",
  "past_due",
  "canceled",
  "unpaid",
  "paused",
] as const;

export const subscriptionSchema = z.object({
  // Null for a custom plan set up for a client without an account; it is
  // then found through its project request.
  uid: z.string().min(1).nullable(),
  // Set on custom plans: the request the admin set the plan up from.
  projectRequestId: z.string().min(1).optional(),
  stripeSubscriptionId: z.string().min(1),
  plan: z.enum(subscriptionPlans),
  // The admin's name for a custom plan; catalog plans take theirs from the
  // catalog.
  name: z.string().min(1).optional(),
  status: z.enum(subscriptionStatuses),
  currentPeriodEnd: z.date(),
  // What Stripe charges each month, in cents. Prices are kept for existing
  // subscribers when the catalog changes, so this can differ from today's
  // offer. Missing on records saved before it was stored.
  monthlyAmount: z.number().int().nonnegative().optional(),
  // False when Stripe emails the client an invoice each month instead of
  // charging their saved card. Missing on records saved before it was
  // stored; those plans pay automatically.
  autoPay: z.boolean().optional(),
  // When Stripe will end the plan: the client canceled it, or its fixed
  // term runs out. Missing while it renews.
  cancelAt: z.date().optional(),
  // When Stripe created the newest event applied, so older ones are skipped.
  lastEventAt: z.date(),
});

export const toCatalogPlanId = (
  value: string | null | undefined,
): CatalogPlanId | undefined => catalogPlanIds.find((plan) => plan === value);

export const toSubscriptionPlan = (
  value: string | null | undefined,
): SubscriptionPlan | undefined =>
  subscriptionPlans.find((plan) => plan === value);

// Terminal in Stripe: the plan is free to buy again and no event revives it.
const endedSubscriptionStatuses: readonly SubscriptionStatus[] = [
  "canceled",
  "incomplete_expired",
];

export const isSubscriptionEnded = (status: SubscriptionStatus) =>
  endedSubscriptionStatuses.includes(status);

// Paid up and renewing, as opposed to waiting on a first or late payment.
const runningSubscriptionStatuses: readonly SubscriptionStatus[] = [
  "active",
  "trialing",
];

// Takes any string so Stripe's own status, which can be newer, checks too.
export const isSubscriptionRunning = (status: string) =>
  runningSubscriptionStatuses.some((running) => running === status);

// Plans stored before auto pay was recorded all charge automatically.
export const paysAutomatically = ({
  autoPay,
}: {
  autoPay?: boolean | undefined;
}): boolean => autoPay ?? true;

type CancelablePlan = {
  status: SubscriptionStatus;
  currentPeriodEnd: Date;
  cancelAt?: Date | undefined;
};

// A fixed-term plan already has an end, but the client can still end it
// sooner, with the period they've paid for.
export const canCancelPlan = ({
  status,
  currentPeriodEnd,
  cancelAt,
}: CancelablePlan): boolean => {
  if (isSubscriptionEnded(status)) return false;
  return cancelAt === undefined || cancelAt > currentPeriodEnd;
};
