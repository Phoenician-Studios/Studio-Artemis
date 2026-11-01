import { z } from "zod";

export const subscriptionPlans = [
  "care_essential",
  "care_pro",
  "ai_assistant",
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

type SubscriptionStatus = (typeof subscriptionStatuses)[number];

export const subscriptionSchema = z.object({
  uid: z.string().min(1),
  stripeSubscriptionId: z.string().min(1),
  plan: z.enum(subscriptionPlans),
  status: z.enum(subscriptionStatuses),
  currentPeriodEnd: z.date(),
});

// Terminal in Stripe: the plan is free to buy again and no event revives it.
const endedSubscriptionStatuses: readonly SubscriptionStatus[] = [
  "canceled",
  "incomplete_expired",
];

export const isSubscriptionEnded = (status: SubscriptionStatus) =>
  endedSubscriptionStatuses.includes(status);
