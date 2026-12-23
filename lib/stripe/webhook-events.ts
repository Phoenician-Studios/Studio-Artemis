import type Stripe from "stripe";
import {
  billingCurrency,
  planForLookupKey,
  planForProductId,
} from "@/lib/stripe/catalog";
import type {
  AdsAfterEnd,
  CatalogPlanId,
  Payment,
  PaymentStatus,
  Subscription,
} from "@/lib/types/models";
import {
  adsAfterEndChoices,
  customPlanId,
  subscriptionStatuses,
  toCatalogPlanId,
  toSubscriptionPlan,
} from "@/lib/validation/subscription";

// Translates Stripe webhook objects into this app's records, so nothing past
// lib/stripe depends on Stripe's types. The uid is resolved by the caller.

export type BillingOwner = { uid: string | null; customerId: string | null };

export type BillingCycle = { anchor: Date; cancelAt: Date | null };

export type BillingEvent =
  | { kind: "payment"; payment: Omit<Payment, "uid">; owner: BillingOwner }
  | {
      kind: "subscription";
      subscription: Omit<Subscription, "uid" | "lastEventAt">;
      billingCycle: BillingCycle;
      owner: BillingOwner;
      // Set when the client started the plan from a request in their portal.
      subscriptionRequestId?: string;
      // What the client chose, which Stripe's collection method follows.
      // Missing on plans started before clients could choose.
      autoPayChoice?: boolean;
    }
  | { kind: "ignored"; reason: string };

// The fields read from each object, so tests can build small fixtures.
export type CheckoutSessionFields = Pick<
  Stripe.Checkout.Session,
  | "id"
  | "mode"
  | "payment_status"
  | "payment_intent"
  | "amount_total"
  | "currency"
  | "metadata"
  | "client_reference_id"
  | "customer"
  | "created"
>;

export type InvoiceFields = Pick<
  Stripe.Invoice,
  | "id"
  | "amount_due"
  | "currency"
  | "description"
  | "number"
  | "created"
  | "customer"
  | "metadata"
> & {
  parent: {
    subscription_details: { metadata: Stripe.Metadata | null } | null;
  } | null;
  lines: { data: { description: string | null }[] };
};

export type SubscriptionFields = Pick<
  Stripe.Subscription,
  | "id"
  | "status"
  | "metadata"
  | "customer"
  | "billing_cycle_anchor"
  | "cancel_at"
  | "collection_method"
> & {
  items: {
    data: {
      current_period_end: number;
      price: {
        lookup_key: string | null;
        unit_amount: number | null;
        product: string | { id: string };
      };
    }[];
  };
};

type ExpandableId = string | { id: string } | null;

export const idOf = (value: ExpandableId): string | null =>
  typeof value === "string" ? value : (value?.id ?? null);

const fromUnixSeconds = (seconds: number) => new Date(seconds * 1000);

const ignored = (reason: string): BillingEvent => ({ kind: "ignored", reason });

// Delayed methods (bank debits) complete the Checkout before the money moves.
const checkoutPaymentStatus = (
  session: CheckoutSessionFields,
): PaymentStatus => (session.payment_status === "unpaid" ? "pending" : "paid");

export const billingEventFromCheckoutSession = (
  session: CheckoutSessionFields,
  status: PaymentStatus = checkoutPaymentStatus(session),
): BillingEvent => {
  if (session.mode !== "payment") {
    return ignored(
      `${session.mode} Checkouts are recorded from their subscription and invoice events.`,
    );
  }

  const projectRequestId = session.metadata?.projectRequestId;
  const paymentRequestId = session.metadata?.paymentRequestId;
  return {
    kind: "payment",
    owner: {
      uid: session.client_reference_id ?? session.metadata?.uid ?? null,
      customerId: idOf(session.customer),
    },
    payment: {
      id: session.id,
      ...(projectRequestId && { projectRequestId }),
      ...(paymentRequestId && { paymentRequestId }),
      checkoutSessionId: session.id,
      invoiceId: null,
      paymentIntentId: idOf(session.payment_intent),
      amount: session.amount_total ?? 0,
      currency: session.currency ?? billingCurrency,
      description: session.metadata?.description ?? "Payment",
      status,
      createdAt: fromUnixSeconds(session.created),
      source: "stripe",
    },
  };
};

// Marks the invoice Checkout issues after a one-time payment, so the client
// has a PDF for their records. The Checkout Session already records that
// payment, so its invoice events are skipped instead of counted twice.
export const checkoutInvoiceMetadata = { source: "checkout" } as const;

const isCheckoutInvoice = (invoice: InvoiceFields) =>
  invoice.metadata?.source === checkoutInvoiceMetadata.source;

const invoiceDescription = (invoice: InvoiceFields): string =>
  invoice.description ??
  invoice.lines.data[0]?.description ??
  `Invoice ${invoice.number ?? invoice.id}`;

export const billingEventFromInvoice = (
  invoice: InvoiceFields,
  status: Extract<PaymentStatus, "paid" | "failed">,
): BillingEvent => {
  if (isCheckoutInvoice(invoice)) {
    return ignored(
      `Invoice ${invoice.id} is recorded from the Checkout Session it was issued for.`,
    );
  }
  const subscriptionMetadata = invoice.parent?.subscription_details?.metadata;
  // Custom plans are set up from a project request, so their monthly charges
  // show on it, even for a client without an account.
  const projectRequestId = subscriptionMetadata?.projectRequestId;
  return {
    kind: "payment",
    owner: {
      uid: subscriptionMetadata?.uid ?? invoice.metadata?.uid ?? null,
      customerId: idOf(invoice.customer),
    },
    payment: {
      id: invoice.id,
      ...(projectRequestId && { projectRequestId }),
      checkoutSessionId: null,
      invoiceId: invoice.id,
      paymentIntentId: null,
      amount: invoice.amount_due,
      currency: invoice.currency,
      description: invoiceDescription(invoice),
      status,
      createdAt: fromUnixSeconds(invoice.created),
      source: "stripe",
    },
  };
};

type ClientCancellation = {
  // Unix seconds: when the client's cancellation ends the subscription.
  endsAt: number;
  // Unix seconds: an end already scheduled for later, put back by an undo.
  previousEnd?: number | null;
  adsAfterEnd?: AdsAfterEnd;
};

// How a cancellation made in the portal is written on the subscription, so
// webhooks can tell it from an end the studio scheduled. Values are strings,
// as Stripe stores them; an empty one removes the key.
export const clientCancellationMetadata = ({
  endsAt,
  previousEnd,
  adsAfterEnd,
}: ClientCancellation): Stripe.MetadataParam => ({
  clientEndsAt: String(endsAt),
  previousEnd: previousEnd ? String(previousEnd) : "",
  adsAfterEnd: adsAfterEnd ?? "",
});

type HostingSwitch = {
  // Unix seconds: the end of the month already paid for at the old price.
  from: number;
  previousPlan: CatalogPlanId;
  // Smallest currency unit (cents), for undoing the switch.
  previousAmount: number;
};

export const hostingSwitchMetadata = ({
  from,
  previousPlan,
  previousAmount,
}: HostingSwitch): Stripe.MetadataParam => ({
  hostingFrom: String(from),
  previousPlan,
  previousAmount: String(previousAmount),
});

export const clearedCancellationMetadata: Stripe.MetadataParam = {
  clientEndsAt: "",
  previousEnd: "",
  adsAfterEnd: "",
  hostingFrom: "",
  previousPlan: "",
  previousAmount: "",
};

const hostingSwitchOf = ({
  metadata,
}: Pick<SubscriptionFields, "metadata">): HostingSwitch | undefined => {
  const previousPlan = toCatalogPlanId(metadata.previousPlan);
  if (!previousPlan || !metadata.hostingFrom) return undefined;
  return {
    from: Number(metadata.hostingFrom),
    previousPlan,
    previousAmount: Number(metadata.previousAmount),
  };
};

// The hosting price is on the subscription from the moment the client cancels
// Care Pro, but the month they paid for is still Care Pro. The switch is over
// once Stripe starts a period past that month.
export const pendingHostingSwitchOf = (
  subscription: Pick<SubscriptionFields, "metadata" | "items">,
): HostingSwitch | undefined => {
  const [item] = subscription.items.data;
  const hostingSwitch = hostingSwitchOf(subscription);
  if (!item || !hostingSwitch) return undefined;
  return item.current_period_end > hostingSwitch.from
    ? undefined
    : hostingSwitch;
};

// Compared with the end itself: metadata left from an earlier cancellation
// must not make an end the studio scheduled later look like the client's.
export const isCanceledByClient = ({
  metadata,
  cancel_at: cancelAt,
}: Pick<SubscriptionFields, "metadata" | "cancel_at">): boolean =>
  cancelAt !== null && metadata.clientEndsAt === String(cancelAt);

type SubscriptionItem = SubscriptionFields["items"]["data"][number];

const catalogPlanOf = ({ price }: SubscriptionItem) =>
  planForLookupKey(price.lookup_key) ?? planForProductId(idOf(price.product));

const findCatalogItem = (subscription: SubscriptionFields) =>
  subscription.items.data
    .map((item) => ({ item, plan: catalogPlanOf(item) }))
    .find(({ plan }) => plan !== undefined);

// The current price's lookup key, or else its catalog product, wins, so a
// plan change made in the Customer Portal is recorded even after the seed
// moved the lookup key to a replacement price. Checkout's metadata covers
// custom plans, whose products aren't in the catalog.
const findPlanItem = (subscription: SubscriptionFields) => {
  const catalogItem = findCatalogItem(subscription);
  if (catalogItem?.plan) {
    return { plan: catalogItem.plan, item: catalogItem.item };
  }

  const plan = toSubscriptionPlan(subscription.metadata.plan);
  const [item] = subscription.items.data;
  return plan && item ? { plan, item } : undefined;
};

// Stored as text because Stripe metadata values are strings.
export const autoPayMetadataValue = (autoPay: boolean) =>
  autoPay ? "on" : "off";

export const autoPayChoiceOf = ({
  metadata,
}: Pick<SubscriptionFields, "metadata">): boolean | undefined => {
  if (metadata.autoPay === autoPayMetadataValue(true)) return true;
  if (metadata.autoPay === autoPayMetadataValue(false)) return false;
  return undefined;
};

const isKnownStatus = (status: string): status is Subscription["status"] =>
  subscriptionStatuses.some((known) => known === status);

export const billingEventFromSubscription = (
  subscription: SubscriptionFields,
): BillingEvent => {
  const planItem = findPlanItem(subscription);
  if (!planItem) {
    return ignored(`Subscription ${subscription.id} is not a catalog plan.`);
  }
  if (!isKnownStatus(subscription.status)) {
    return ignored(`Unknown subscription status "${subscription.status}".`);
  }

  const { unit_amount } = planItem.item.price;
  const isCustomPlan = planItem.plan === customPlanId;
  const customPlanName = isCustomPlan
    ? subscription.metadata.planName
    : undefined;
  const { projectRequestId, subscriptionRequestId } = subscription.metadata;
  const hostingSwitch = pendingHostingSwitchOf(subscription);
  const completedSwitch =
    !hostingSwitch && planItem.plan === "website_hosting"
      ? hostingSwitchOf(subscription)
      : undefined;
  const monthlyAmount = hostingSwitch?.previousAmount ?? unit_amount;
  const adsAfterEnd = adsAfterEndChoices.find(
    (choice) => choice === subscription.metadata.adsAfterEnd,
  );
  const autoPayChoice = autoPayChoiceOf(subscription);
  const cancelAt =
    subscription.cancel_at === null
      ? null
      : fromUnixSeconds(subscription.cancel_at);
  return {
    kind: "subscription",
    owner: {
      uid: subscription.metadata.uid ?? null,
      customerId: idOf(subscription.customer),
    },
    subscription: {
      id: subscription.id,
      stripeSubscriptionId: subscription.id,
      plan: hostingSwitch?.previousPlan ?? planItem.plan,
      ...(customPlanName && { name: customPlanName }),
      ...(projectRequestId && { projectRequestId }),
      status: subscription.status,
      currentPeriodEnd: fromUnixSeconds(planItem.item.current_period_end),
      ...(monthlyAmount !== null && { monthlyAmount }),
      autoPay: subscription.collection_method === "charge_automatically",
      ...(cancelAt && { cancelAt }),
      ...(isCanceledByClient(subscription) && {
        canceledByClient: true,
        ...(adsAfterEnd && { adsAfterEnd }),
      }),
      ...(hostingSwitch && {
        hostingFrom: fromUnixSeconds(hostingSwitch.from),
        ...(unit_amount !== null && { hostingAmount: unit_amount }),
      }),
      ...(completedSwitch && {
        movedToHostingAt: fromUnixSeconds(completedSwitch.from),
      }),
    },
    billingCycle: {
      anchor: fromUnixSeconds(subscription.billing_cycle_anchor),
      cancelAt,
    },
    ...(subscriptionRequestId && { subscriptionRequestId }),
    ...(autoPayChoice !== undefined && { autoPayChoice }),
  };
};

export const billingEventFromStripeEvent = (
  event: Stripe.Event,
): BillingEvent => {
  switch (event.type) {
    case "checkout.session.completed":
    case "checkout.session.async_payment_succeeded":
      return billingEventFromCheckoutSession(event.data.object);
    case "checkout.session.async_payment_failed":
      return billingEventFromCheckoutSession(event.data.object, "failed");
    case "invoice.paid":
      return billingEventFromInvoice(event.data.object, "paid");
    case "invoice.payment_failed":
      return billingEventFromInvoice(event.data.object, "failed");
    case "customer.subscription.created":
    case "customer.subscription.updated":
    case "customer.subscription.deleted":
      return billingEventFromSubscription(event.data.object);
    default:
      return ignored(`Unhandled event type ${event.type}.`);
  }
};
