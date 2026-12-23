import { z } from "zod";
import type {
  CatalogPlanId,
  Subscription,
  SubscriptionPlan,
  SubscriptionStatus,
} from "@/lib/types/models";

// The monthly services on sale, each with a price seeded in Stripe.
export const offeredPlanIds = [
  "website_hosting",
  "care_pro",
  "ai_assistant",
  "ads_management",
] as const;

// No longer sold. Clients who started one keep it, so it is still recognised.
const retiredPlanIds = ["care_essential", "website_monthly"] as const;

export const catalogPlanIds = [...offeredPlanIds, ...retiredPlanIds] as const;

// A plan an admin prices for one client. Its price exists only on that
// client's subscription, so it has no lookup key and can't be bought.
export const customPlanId = "custom";

// What happens to a client's ads once we stop managing them.
export const adsAfterEndChoices = ["pause", "run"] as const;

// What a client picks when canceling: end the service, keep the website online
// on hosting alone, or say what happens to their ads.
const cancellationChoices = [
  "end",
  "keep_hosting",
  "pause_ads",
  "leave_ads_running",
] as const;

export const cancellationChoiceSchema = z.enum(cancellationChoices);

// The date the client was shown when they confirmed.
export const serviceEndSchema = z.date();

export type CancellationChoice = z.infer<typeof cancellationChoiceSchema>;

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
  // Set when the client canceled it in the portal, so they can undo it. An
  // end the studio scheduled is not theirs to undo.
  canceledByClient: z.boolean().optional(),
  // Ads management the client canceled: what to do with their ads that day.
  adsAfterEnd: z.enum(adsAfterEndChoices).optional(),
  // Care Pro the client canceled while keeping their website online: when the
  // subscription renews as website hosting, and what it then charges.
  hostingFrom: z.date().optional(),
  hostingAmount: z.number().int().nonnegative().optional(),
  // Website hosting that Care Pro turned into, and when: the studio still has
  // Care Pro's own work to stop around that day.
  movedToHostingAt: z.date().optional(),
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

type CancelablePlan = Pick<
  Subscription,
  "plan" | "status" | "currentPeriodEnd" | "cancelAt" | "hostingFrom"
>;

// A fixed-term plan already has an end, but the client can still end it
// sooner, with the period they've paid for.
export const canCancelPlan = (plan: Omit<CancelablePlan, "plan">): boolean =>
  !isSubscriptionEnded(plan.status) && endingDateOf(plan) === undefined;

// The new amount starts with the next period. One that renews as hosting has
// its next price set already.
export const canChangePlanAmount = ({
  status,
  hostingFrom,
}: Pick<Subscription, "status" | "hostingFrom">): boolean =>
  !isSubscriptionEnded(status) && hostingFrom === undefined;

// When the service stops, once it no longer renews as it is. A fixed term's
// last day counts only in its last month.
export const endingDateOf = ({
  currentPeriodEnd,
  cancelAt,
  hostingFrom,
}: Pick<CancelablePlan, "currentPeriodEnd" | "cancelAt" | "hostingFrom">):
  Date | undefined => {
  if (hostingFrom) return hostingFrom;
  return cancelAt && cancelAt <= currentPeriodEnd ? cancelAt : undefined;
};

// A pay-monthly website runs for a fixed term, so its end can't be lifted.
export const hasFixedTerm = ({ plan }: Pick<Subscription, "plan">): boolean =>
  plan === "website_monthly";

// A client's own cancellation, until the service stops.
export const canUndoCancellation = (
  plan: CancelablePlan & Pick<Subscription, "canceledByClient">,
): boolean =>
  !isSubscriptionEnded(plan.status) &&
  !hasFixedTerm(plan) &&
  (plan.hostingFrom !== undefined ||
    (plan.canceledByClient === true && endingDateOf(plan) !== undefined));

const websiteHostingPlans: readonly SubscriptionPlan[] = [
  "website_hosting",
  "care_essential",
  "care_pro",
  "website_monthly",
];

type HostingPlan = CancelablePlan & Pick<Subscription, "id">;

// Another of the client's plans that keeps their website online after this one
// ends, like the hosting they had before moving to Care Pro.
export const otherHostingPlanOf = <Plan extends HostingPlan>(
  plan: Pick<Plan, "id">,
  plans: readonly Plan[],
): Plan | undefined =>
  plans.find(
    (other) =>
      other.id !== plan.id &&
      websiteHostingPlans.includes(other.plan) &&
      isSubscriptionRunning(other.status) &&
      (other.hostingFrom !== undefined || endingDateOf(other) === undefined),
  );
