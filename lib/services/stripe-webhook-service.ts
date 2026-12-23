import "server-only";
import { getAdminFirestore } from "@/lib/firebase/admin";
import {
  createPaymentsRepository,
  type PaymentsRepository,
} from "@/lib/repositories/payments-repository";
import {
  createPaymentRequestsRepository,
  type PaymentRequestsRepository,
} from "@/lib/repositories/payment-requests-repository";
import {
  createStripeEventsRepository,
  type StripeEventsRepository,
} from "@/lib/repositories/stripe-events-repository";
import {
  createSubscriptionsRepository,
  type SubscriptionsRepository,
} from "@/lib/repositories/subscriptions-repository";
import {
  createSubscriptionRequestsRepository,
  type SubscriptionRequestsRepository,
} from "@/lib/repositories/subscription-requests-repository";
import {
  createProjectRequestsRepository,
  type ProjectRequestsRepository,
} from "@/lib/repositories/project-requests-repository";
import {
  createUsersRepository,
  type UsersRepository,
} from "@/lib/repositories/users-repository";
import {
  getStripeGateway,
  type ParsedWebhookEvent,
  type StripeGateway,
} from "@/lib/stripe/stripe-gateway";
import { fixedTermEndFor } from "@/lib/stripe/catalog";
import type { BillingEvent, BillingOwner } from "@/lib/stripe/webhook-events";
import type { Payment, PaymentRequest, Subscription } from "@/lib/types/models";
import {
  canTransitionPayment,
  isRecordedByStudio,
} from "@/lib/validation/payment";
import { paymentRequestAfterPayment } from "@/lib/validation/payment-request";
import { subscriptionRequestAfterSubscription } from "@/lib/validation/subscription-request";
import {
  isSubscriptionEnded,
  isSubscriptionRunning,
  paysAutomatically,
} from "@/lib/validation/subscription";

export type WebhookOutcome =
  | { status: "processed" }
  | { status: "duplicate" }
  | { status: "ignored"; reason: string };

type PaymentEvent = Extract<BillingEvent, { kind: "payment" }>;
type SubscriptionEvent = Extract<BillingEvent, { kind: "subscription" }>;

type StripeWebhookServiceDependencies = {
  stripe: Pick<
    StripeGateway,
    | "parseWebhookEvent"
    | "endSubscriptionAt"
    | "syncAutoPayChoice"
    | "listCustomPlanEvents"
  >;
  payments: Pick<PaymentsRepository, "upsertWithRequest">;
  subscriptions: Pick<SubscriptionsRepository, "replaceIf">;
  paymentRequests: Pick<PaymentRequestsRepository, "update">;
  subscriptionRequests: Pick<SubscriptionRequestsRepository, "update">;
  users: Pick<UsersRepository, "findByStripeCustomerId">;
  projectRequests: Pick<
    ProjectRequestsRepository,
    "findById" | "claimGuestRecords"
  >;
  stripeEvents: Pick<StripeEventsRepository, "hasProcessed" | "markProcessed">;
  now: () => Date;
};

const processed: WebhookOutcome = { status: "processed" };

const ignored = (reason: string): WebhookOutcome => ({
  status: "ignored",
  reason,
});

type PaymentDecision =
  | { kind: "write"; payment: Payment }
  | { kind: "skip"; reason: "no-owner" | "studio-record" | "later-status" };

// An admin may move a payment request to another project after Checkout
// started, so the request's current link wins over Checkout's metadata.
// A request deleted since leaves the metadata as the only record.
const currentProjectOf = (
  { paymentRequestId, projectRequestId }: PaymentEvent["payment"],
  request: PaymentRequest | undefined,
): string | undefined =>
  paymentRequestId && request ? request.projectRequestId : projectRequestId;

const decidePayment = ({
  payment,
  uid,
  stored,
  request,
}: {
  payment: PaymentEvent["payment"];
  uid: string | null;
  stored: Payment | undefined;
  request: PaymentRequest | undefined;
}): PaymentDecision => {
  const projectRequestId = currentProjectOf(payment, request);
  // A payment requested from a project request is kept even when its
  // client has no account, so the admin still sees it settle.
  if (!uid && !projectRequestId) return { kind: "skip", reason: "no-owner" };

  const incoming = { ...payment, uid, projectRequestId };
  if (!stored) return { kind: "write", payment: incoming };
  // A payment the studio recorded is never Stripe's to change. A stored
  // one keeps its project: moving its request moved it there.
  if (isRecordedByStudio(stored)) {
    return { kind: "skip", reason: "studio-record" };
  }
  if (!canTransitionPayment(stored.status, payment.status)) {
    return { kind: "skip", reason: "later-status" };
  }
  return {
    kind: "write",
    payment: { ...incoming, projectRequestId: stored.projectRequestId },
  };
};

export const createStripeWebhookService = ({
  stripe,
  payments,
  subscriptions,
  paymentRequests,
  subscriptionRequests,
  users,
  projectRequests,
  stripeEvents,
  now,
}: StripeWebhookServiceDependencies) => {
  // Metadata is set on everything this app creates; the customer lookup
  // covers charges made from the Stripe dashboard or Customer Portal. A
  // guest's request may have been linked to an account since Checkout, which
  // Stripe's metadata doesn't know, so the project's owner is the last word.
  const resolveUid = async (
    { uid, customerId }: BillingOwner,
    projectRequestId: string | undefined,
  ): Promise<string | null> => {
    if (uid) return uid;
    const customer = customerId
      ? await users.findByStripeCustomerId(customerId)
      : undefined;
    if (customer) return customer.id;
    if (!projectRequestId) return null;
    return (await projectRequests.findById(projectRequestId))?.uid ?? null;
  };

  // The request may be linked to an account between reading its owner and
  // storing the record. Runs after every guest delivery, even one that wrote
  // nothing, so a retry repairs what an interrupted attempt left behind.
  const settleOwner = async (
    { uid }: BillingOwner,
    projectRequestId: string | undefined,
  ) => {
    if (uid || !projectRequestId) return;
    await projectRequests.claimGuestRecords(projectRequestId);
  };

  // Runs on every delivery, even when the payment itself was already stored,
  // so a request settles even if an earlier attempt failed after that write.
  // A request deleted since is no reason to refuse the money.
  const settlePaymentRequest = async (
    {
      paymentRequestId,
      status,
      checkoutSessionId,
      amount,
    }: PaymentEvent["payment"],
    eventAt: Date,
  ) => {
    if (!paymentRequestId || !checkoutSessionId) return;
    await paymentRequests.update(paymentRequestId, (stored) =>
      paymentRequestAfterPayment(stored, {
        status,
        checkoutSessionId,
        amount,
        at: eventAt,
      }),
    );
  };

  const recordPayment = async (
    { payment, owner }: PaymentEvent,
    eventAt: Date,
  ): Promise<WebhookOutcome> => {
    const uid = await resolveUid(owner, payment.projectRequestId);
    // Decided in the transaction that reads the request, which may run more
    // than once, so only its last run counts.
    let decision: PaymentDecision | undefined;
    await payments.upsertWithRequest(
      payment.id,
      payment.paymentRequestId,
      (stored, request) => {
        decision = decidePayment({ payment, uid, stored, request });
        return decision.kind === "write" ? decision.payment : undefined;
      },
    );
    if (!decision) throw new Error(`Payment ${payment.id} was not decided.`);
    if (decision.kind === "skip" && decision.reason === "no-owner") {
      return ignored(`No user owns payment ${payment.id}.`);
    }

    await settleOwner(owner, payment.projectRequestId);
    await settlePaymentRequest(payment, eventAt);
    if (decision.kind === "write") return processed;
    return ignored(
      decision.reason === "studio-record"
        ? `Payment ${payment.id} was recorded by the studio.`
        : `Payment ${payment.id} already has a later status.`,
    );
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

  // Checkout can't end a subscription by itself, so a fixed-term plan gets
  // its end date from the first event that shows it running without one.
  // A cancellation the client already scheduled is left as it is.
  const scheduleFixedTermEnd = async ({
    subscription,
    billingCycle,
  }: SubscriptionEvent) => {
    const endsAt = fixedTermEndFor(subscription.plan, billingCycle.anchor);
    if (!endsAt || billingCycle.cancelAt) return;
    if (isSubscriptionEnded(subscription.status)) return;

    await stripe.endSubscriptionAt({
      subscriptionId: subscription.stripeSubscriptionId,
      endsAt,
    });
  };

  // Checkout can't start a plan on emailed invoices, so a client who opted
  // out of auto pay is switched once the first payment has gone through.
  // The event only says a sync may be needed: the gateway applies the
  // choice Stripe holds now, so an older event can't undo a newer toggle.
  const applyAutoPayChoice = async ({
    subscription,
    autoPayChoice,
  }: SubscriptionEvent) => {
    if (autoPayChoice === undefined) return;
    if (!isSubscriptionRunning(subscription.status)) return;
    if (paysAutomatically(subscription) === autoPayChoice) return;

    await stripe.syncAutoPayChoice(subscription.stripeSubscriptionId);
  };

  // Like a payment request, this runs on every delivery, stale ones too: the
  // request only moves forward, so an old event can't undo a newer one.
  const settleSubscriptionRequest = async (
    { subscription, subscriptionRequestId }: SubscriptionEvent,
    eventAt: Date,
  ) => {
    if (!subscriptionRequestId) return;
    await subscriptionRequests.update(subscriptionRequestId, (stored) =>
      subscriptionRequestAfterSubscription(stored, {
        status: subscription.status,
        subscriptionId: subscription.stripeSubscriptionId,
        at: eventAt,
      }),
    );
  };

  const recordSubscription = async (
    event: SubscriptionEvent,
    eventAt: Date,
  ): Promise<WebhookOutcome> => {
    const { subscription, owner } = event;
    // Like payments, a custom plan is kept for its project request even when
    // the client has no account, so the admin can still manage it.
    const uid = await resolveUid(owner, subscription.projectRequestId);
    if (!uid && !subscription.projectRequestId) {
      return ignored(`No user owns subscription ${subscription.id}.`);
    }

    const written = await subscriptions.replaceIf(
      { ...subscription, uid, lastEventAt: eventAt },
      (stored) => !isStale(stored, subscription, eventAt),
    );
    await settleOwner(owner, subscription.projectRequestId);
    await settleSubscriptionRequest(event, eventAt);
    if (!written) {
      return ignored(`Subscription ${subscription.id} has a newer state.`);
    }

    await scheduleFixedTermEnd(event);
    await applyAutoPayChoice(event);
    return processed;
  };

  const apply = ({
    billingEvent,
    createdAt,
  }: ParsedWebhookEvent): Promise<WebhookOutcome> => {
    switch (billingEvent.kind) {
      case "payment":
        return recordPayment(billingEvent, createdAt);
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

  // One-off backfill for custom plans stored before guest plans and request
  // links were kept. Stamped with the sync time, so only a newer webhook
  // event replaces what it writes.
  const syncCustomPlans = async (): Promise<{ synced: number }> => {
    const syncedAt = now();
    const outcomes = [];
    for (const event of await stripe.listCustomPlanEvents()) {
      outcomes.push(await recordSubscription(event, syncedAt));
    }
    return {
      synced: outcomes.filter(({ status }) => status === "processed").length,
    };
  };

  return { handleEvent, syncCustomPlans };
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
    paymentRequests: createPaymentRequestsRepository(db),
    subscriptionRequests: createSubscriptionRequestsRepository(db),
    users: createUsersRepository(db),
    projectRequests: createProjectRequestsRepository(db),
    stripeEvents: createStripeEventsRepository(db),
    now: () => new Date(),
  });
};
