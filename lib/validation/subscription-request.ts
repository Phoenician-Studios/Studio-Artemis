import { z } from "zod";
import type {
  SubscriptionRequest,
  SubscriptionRequestStatus,
  SubscriptionStatus,
} from "@/lib/types/models";
import { paymentSources } from "@/lib/validation/payment";
import { paymentRequestStatuses } from "@/lib/validation/payment-request";
import { offeredPlanIds } from "@/lib/validation/subscription";

// A monthly plan the studio asks a client to start, paid from the portal like
// a one-time payment request and sharing its lifecycle: open (waiting for the
// client), processing (Checkout finished, the first payment still clearing),
// paid (the subscription started) and canceled (withdrawn by the admin).
export const subscriptionRequestStatuses = paymentRequestStatuses;

export const subscriptionRequestSchema = z.object({
  // Requests are paid from the portal, so the client always has an account.
  uid: z.string().min(1),
  // Set when the admin requested it from a project request.
  projectRequestId: z.string().min(1).optional(),
  // The monthly service it starts. Missing for a plan of the admin's own.
  plan: z.enum(offeredPlanIds).optional(),
  // Shown on Checkout, the client's invoices and the Stripe dashboard.
  planName: z.string().min(1).max(120),
  // Smallest currency unit (cents), before tax.
  monthlyAmount: z.number().int().positive(),
  currency: z.string().length(3).toLowerCase(),
  status: z.enum(subscriptionRequestStatuses),
  createdAt: z.date(),
  // The subscription that fulfilled it (or is still starting).
  subscriptionId: z.string().min(1).optional(),
  // Subscriptions whose first payment never cleared. Their Checkouts stay
  // "complete" in Stripe, so a new attempt must look past them.
  failedSubscriptionIds: z.array(z.string().min(1)).optional(),
  paidAt: z.date().optional(),
  canceledAt: z.date().optional(),
  // Requests stored before manual ones existed have no source; all were
  // started through Checkout. A manual plan runs outside Stripe and was
  // recorded by an admin: paid means it is running, canceled that it ended.
  source: z.enum(paymentSources).default("stripe"),
});

type SubscriptionChange = {
  status: SubscriptionStatus;
  subscriptionId: string;
  // When Stripe reported it.
  at: Date;
};

const recordFailure = (
  stored: SubscriptionRequest,
  subscriptionId: string,
): SubscriptionRequest | undefined => {
  const failedIds = stored.failedSubscriptionIds ?? [];
  if (failedIds.includes(subscriptionId)) return undefined;
  const withFailure = {
    ...stored,
    failedSubscriptionIds: [...failedIds, subscriptionId],
  };
  const wasProcessingThisSubscription =
    stored.status === "processing" && stored.subscriptionId === subscriptionId;
  if (!wasProcessingThisSubscription) return withFailure;
  // The repository drops undefined fields, so the failed subscription goes.
  return { ...withFailure, status: "open", subscriptionId: undefined };
};

// What a subscription event does to its request, or undefined when it changes
// nothing. Stripe may deliver events late or twice, so a request only moves
// forward, and once paid it ignores the plan's later life (renewals, a
// cancellation): the plan itself shows that. A subscription that starts
// after a withdrawal is still recorded, since the client is paying for it.
export const subscriptionRequestAfterSubscription = (
  stored: SubscriptionRequest,
  { status, subscriptionId, at }: SubscriptionChange,
): SubscriptionRequest | undefined => {
  // Recorded by the studio, so no subscription ever settles it.
  if (stored.source === "manual") return undefined;
  if (stored.status === "paid") return undefined;
  // Only an expired first invoice proves the plan never started. A
  // cancellation may arrive ahead of the event that started the plan, and
  // reopening on it could let the client start a second one.
  if (status === "incomplete_expired") {
    return recordFailure(stored, subscriptionId);
  }
  if (status === "canceled") return undefined;
  if (status === "incomplete") {
    const hasFailed = stored.failedSubscriptionIds?.includes(subscriptionId);
    if (hasFailed) return undefined;
    if (stored.status !== "open" && stored.status !== "canceled") {
      return undefined;
    }
    return { ...stored, status: "processing", subscriptionId };
  }
  return { ...stored, status: "paid", subscriptionId, paidAt: at };
};

// Still waiting on the client: what the portal badge and banner show, and
// what Start subscription accepts. A processing request stays here because
// Stripe can report a subscription incomplete while its Checkout is still
// open (a declined card, a pending approval); the gateway then resumes that
// Checkout, and still refuses a second one once a Checkout has completed.
export const dueSubscriptionRequestStatuses = [
  "open",
  "processing",
] as const satisfies readonly SubscriptionRequestStatus[];

type DueSubscriptionRequestStatus =
  (typeof dueSubscriptionRequestStatuses)[number];

export const isSubscriptionRequestDue = (
  status: SubscriptionRequestStatus,
): status is DueSubscriptionRequestStatus =>
  dueSubscriptionRequestStatuses.some((due) => due === status);

// Money may already be moving once Checkout finishes, so only an untouched
// request can be withdrawn.
export const canCancelSubscriptionRequest = (
  status: SubscriptionRequestStatus,
): status is "open" => status === "open";

// Why a request can't be started or withdrawn.
export type ClosedSubscriptionRequestStatus = Exclude<
  SubscriptionRequestStatus,
  "open"
>;

// Stripe holds the truth about a plan request once a subscription touched it
// or it left open: its amount, status and dates are then the webhook's alone.
export const isStripeBackedSubscriptionRequest = ({
  source,
  status,
  subscriptionId,
  failedSubscriptionIds = [],
}: Pick<
  SubscriptionRequest,
  "source" | "status" | "subscriptionId" | "failedSubscriptionIds"
>): boolean =>
  subscriptionId !== undefined ||
  failedSubscriptionIds.length > 0 ||
  (source === "stripe" && status !== "open");
