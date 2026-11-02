import { z } from "zod";
import type { SubscriptionPlan, SubscriptionStatus } from "@/lib/types/models";

export const subscriptionPlans = [
  "care_essential",
  "care_pro",
  "ai_assistant",
  "website_monthly",
] as const;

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
  uid: z.string().min(1),
  stripeSubscriptionId: z.string().min(1),
  plan: z.enum(subscriptionPlans),
  status: z.enum(subscriptionStatuses),
  currentPeriodEnd: z.date(),
  // What Stripe charges each month, in cents. Prices are kept for existing
  // subscribers when the catalog changes, so this can differ from today's
  // offer. Missing on records saved before it was stored.
  monthlyAmount: z.number().int().nonnegative().optional(),
  // When Stripe created the newest event applied, so older ones are skipped.
  lastEventAt: z.date(),
});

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
