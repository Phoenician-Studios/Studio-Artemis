import "server-only";
import { getAdminFirestore } from "@/lib/firebase/admin";
import {
  createPaymentsRepository,
  type PaymentsRepository,
} from "@/lib/repositories/payments-repository";
import {
  createStripeEventsRepository,
  type StripeEventsRepository,
} from "@/lib/repositories/stripe-events-repository";
import {
  createSubscriptionsRepository,
  type SubscriptionsRepository,
} from "@/lib/repositories/subscriptions-repository";
import {
  createUsersRepository,
  type UsersRepository,
} from "@/lib/repositories/users-repository";
import {
  getStripeGateway,
  type ParsedWebhookEvent,
  type StripeGateway,
} from "@/lib/stripe/stripe-gateway";
import type { BillingEvent, BillingOwner } from "@/lib/stripe/webhook-events";
import type { Subscription } from "@/lib/types/models";
import { canTransitionPayment } from "@/lib/validation/payment";
import { isSubscriptionEnded } from "@/lib/validation/subscription";

export type WebhookOutcome =
  | { status: "processed" }
  | { status: "duplicate" }
  | { status: "ignored"; reason: string };

type PaymentEvent = Extract<BillingEvent, { kind: "payment" }>;
type SubscriptionEvent = Extract<BillingEvent, { kind: "subscription" }>;

type StripeWebhookServiceDependencies = {
  stripe: Pick<StripeGateway, "parseWebhookEvent">;
  payments: Pick<PaymentsRepository, "replaceIf">;
  subscriptions: Pick<SubscriptionsRepository, "replaceIf">;
  users: Pick<UsersRepository, "findByStripeCustomerId">;
  stripeEvents: Pick<StripeEventsRepository, "hasProcessed" | "markProcessed">;
  now: () => Date;
};

const processed: WebhookOutcome = { status: "processed" };

const ignored = (reason: string): WebhookOutcome => ({
  status: "ignored",
  reason,
});

export const createStripeWebhookService = ({
  stripe,
  payments,
  subscriptions,
  users,
  stripeEvents,
  now,
}: StripeWebhookServiceDependencies) => {
  // Metadata is set on everything this app creates; the customer lookup
  // covers charges made from the Stripe dashboard or Customer Portal.
  const resolveUid = async ({
    uid,
    customerId,
  }: BillingOwner): Promise<string | undefined> => {
    if (uid) return uid;
    if (!customerId) return undefined;
    return (await users.findByStripeCustomerId(customerId))?.id;
  };

  const recordPayment = async ({
    payment,
    owner,
  }: PaymentEvent): Promise<WebhookOutcome> => {
    // A payment requested from a project request is kept even when its
    // client has no account, so the admin still sees it settle.
    const uid = (await resolveUid(owner)) ?? null;
    if (!uid && !payment.projectRequestId) {
      return ignored(`No user owns payment ${payment.id}.`);
    }

    const written = await payments.replaceIf(
      { ...payment, uid },
      (stored) =>
        !stored || canTransitionPayment(stored.status, payment.status),
    );
    return written
      ? processed
      : ignored(`Payment ${payment.id} already has a later status.`);
  };

  // Stripe doesn't guarantee delivery order. Each subscription event carries
  // the whole object, so the newest event wins; ties (several events in one
  // second) apply in arrival order. An ended subscription is never revived.
  const isStale = (
    stored: Subscription | undefined,
    incoming: SubscriptionEvent["subscription"],
    eventAt: Date,
  ) =>
    stored !== undefined &&
    (eventAt < stored.lastEventAt ||
      (isSubscriptionEnded(stored.status) &&
        !isSubscriptionEnded(incoming.status)));

  const recordSubscription = async (
    { subscription, owner }: SubscriptionEvent,
    eventAt: Date,
  ): Promise<WebhookOutcome> => {
    const uid = await resolveUid(owner);
    if (!uid) return ignored(`No user owns subscription ${subscription.id}.`);

    const written = await subscriptions.replaceIf(
      { ...subscription, uid, lastEventAt: eventAt },
      (stored) => !isStale(stored, subscription, eventAt),
    );
    return written
      ? processed
      : ignored(`Subscription ${subscription.id} has a newer state.`);
  };

  const apply = ({
    billingEvent,
    createdAt,
  }: ParsedWebhookEvent): Promise<WebhookOutcome> => {
    switch (billingEvent.kind) {
      case "payment":
        return recordPayment(billingEvent);
      case "subscription":
        return recordSubscription(billingEvent, createdAt);
      case "ignored":
        return Promise.resolve(ignored(billingEvent.reason));
    }
  };

  // The event is marked only after its writes succeed, so a failure returns
  // an error and Stripe retries it. Writes overwrite whole documents, so a
  // retry racing the original is harmless.
  const handleEvent = async (
    payload: string,
    signature: string,
  ): Promise<WebhookOutcome> => {
    const event = stripe.parseWebhookEvent(payload, signature);
    if (await stripeEvents.hasProcessed(event.id)) {
      return { status: "duplicate" };
    }

    const outcome = await apply(event);
    await stripeEvents.markProcessed({
      id: event.id,
      type: event.type,
      processedAt: now(),
    });
    return outcome;
  };

  return { handleEvent };
};

export type StripeWebhookService = ReturnType<
  typeof createStripeWebhookService
>;

export const getStripeWebhookService = (): StripeWebhookService => {
  const db = getAdminFirestore();
  return createStripeWebhookService({
    stripe: getStripeGateway(),
    payments: createPaymentsRepository(db),
    subscriptions: createSubscriptionsRepository(db),
    users: createUsersRepository(db),
    stripeEvents: createStripeEventsRepository(db),
    now: () => new Date(),
  });
};
