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
  type StripeGateway,
} from "@/lib/stripe/stripe-gateway";
import type { BillingEvent, BillingOwner } from "@/lib/stripe/webhook-events";
import { isSubscriptionEnded } from "@/lib/validation/subscription";

export type WebhookOutcome =
  | { status: "processed" }
  | { status: "duplicate" }
  | { status: "ignored"; reason: string };

type PaymentEvent = Extract<BillingEvent, { kind: "payment" }>;
type SubscriptionEvent = Extract<BillingEvent, { kind: "subscription" }>;

type StripeWebhookServiceDependencies = {
  stripe: Pick<StripeGateway, "parseWebhookEvent">;
  payments: Pick<PaymentsRepository, "findById" | "save">;
  subscriptions: Pick<SubscriptionsRepository, "findById" | "save">;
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
    const uid = await resolveUid(owner);
    if (!uid) return ignored(`No user owns payment ${payment.id}.`);

    // Stripe doesn't guarantee delivery order, so a late failure must not
    // undo a charge that already succeeded.
    const existing = await payments.findById(payment.id);
    if (existing?.status === "paid" && payment.status !== "paid") {
      return ignored(`Payment ${payment.id} is already paid.`);
    }

    await payments.save({ ...payment, uid });
    return processed;
  };

  const recordSubscription = async ({
    subscription,
    owner,
  }: SubscriptionEvent): Promise<WebhookOutcome> => {
    const uid = await resolveUid(owner);
    if (!uid) return ignored(`No user owns subscription ${subscription.id}.`);

    // Likewise, a late update must not revive a subscription that has ended.
    const existing = await subscriptions.findById(subscription.id);
    if (
      existing &&
      isSubscriptionEnded(existing.status) &&
      !isSubscriptionEnded(subscription.status)
    ) {
      return ignored(`Subscription ${subscription.id} has already ended.`);
    }

    await subscriptions.save({ ...subscription, uid });
    return processed;
  };

  const apply = (billingEvent: BillingEvent): Promise<WebhookOutcome> => {
    switch (billingEvent.kind) {
      case "payment":
        return recordPayment(billingEvent);
      case "subscription":
        return recordSubscription(billingEvent);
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

    const outcome = await apply(event.billingEvent);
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
