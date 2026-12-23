import "server-only";
import Stripe from "stripe";
import {
  billingCurrency,
  catalogPlans,
  checkoutLookupKeysFor,
  planForProductId,
} from "@/lib/stripe/catalog";
import { getServerEnv } from "@/lib/env";
import { getStripe, getStripeWebhookSecret } from "@/lib/stripe/client";
import {
  CancellationNotReversibleError,
  CatalogPriceMissingError,
  CheckoutAlreadyCompletedError,
  ServiceChangedError,
  WebhookSignatureError,
} from "@/lib/stripe/errors";
import { serviceLineProductData } from "@/lib/stripe/tax-codes";
import {
  billingEventFromStripeEvent,
  autoPayChoiceOf,
  autoPayMetadataValue,
  billingEventFromSubscription,
  checkoutInvoiceMetadata,
  clearedCancellationMetadata,
  clientCancellationMetadata,
  hostingSwitchMetadata,
  idOf,
  isCanceledByClient,
  pendingHostingSwitchOf,
  type BillingEvent,
} from "@/lib/stripe/webhook-events";
import type {
  AdsAfterEnd,
  CatalogPlanId,
  Invoice,
  InvoiceHistory,
  InvoiceStatus,
  OfferedPlanId,
  PaymentRequestItem,
} from "@/lib/types/models";
import {
  customPlanId,
  isSubscriptionRunning,
} from "@/lib/validation/subscription";

// The slice of the SDK this app uses, so tests can fake it.
export type StripeApi = {
  customers: Pick<Stripe["customers"], "create" | "listPaymentMethods">;
  prices: Pick<Stripe["prices"], "list">;
  checkout: {
    sessions: Pick<
      Stripe["checkout"]["sessions"],
      "list" | "create" | "expire" | "retrieve"
    >;
  };
  subscriptions: Pick<Stripe["subscriptions"], "update" | "retrieve" | "list">;
  invoices: Pick<Stripe["invoices"], "list" | "retrieve">;
  invoicePayments: Pick<Stripe["invoicePayments"], "list">;
  paymentIntents: Pick<Stripe["paymentIntents"], "retrieve">;
  charges: Pick<Stripe["charges"], "retrieve">;
  billingPortal: {
    sessions: Pick<Stripe["billingPortal"]["sessions"], "create">;
  };
  webhooks: Pick<Stripe["webhooks"], "constructEvent">;
};

export type CheckoutLink = { id: string; url: string };

// Mounted on our own page by Stripe.js instead of redirecting to Stripe.
export type EmbeddedCheckout = { id: string; clientSecret: string };

type ReturnUrls = { successUrl: string; cancelUrl: string };

type NewCustomer = { uid: string; email: string; name: string | null };

type SubscriptionCheckout = {
  // Embedded Checkout has no cancel URL: the client just closes it.
  returnUrl: string;
  customerId: string;
  uid: string;
  plan: CatalogPlanId;
  // 1 for the client's first purchase of this plan, 2 after that one ended,
  // and so on. Part of the idempotency key, so a repurchase never replays the
  // completed Checkout of an earlier purchase.
  purchaseNumber: number;
};

type NewRequestCustomer = {
  projectRequestId: string;
  email: string;
  name: string;
};

// One separately stated service or deliverable on a Checkout.
export type CheckoutLineItem = {
  description: string;
  // Smallest currency unit (cents), before tax.
  amount: number;
};

type PaymentCheckout = ReturnUrls & {
  customerId: string;
  // Null when the client has no account yet.
  uid: string | null;
  projectRequestId?: string;
  // The lines in one sentence, for the payment record and the dashboard.
  description: string;
  lineItems: readonly CheckoutLineItem[];
};

type PaymentRequestCheckout = {
  // Embedded Checkout has no cancel URL: the client just closes it.
  returnUrl: string;
  customerId: string;
  uid: string;
  paymentRequestId: string;
  // Set when the request was made from a project request, so the payment
  // shows on it too.
  projectRequestId?: string;
  // Completed Checkouts whose bank debit failed, which a retry may follow.
  failedSessionIds: readonly string[];
  // Shown on the client's receipt and the Stripe dashboard.
  description: string;
  // One Checkout line each.
  items: readonly PaymentRequestItem[];
};

type MonthlyPlanCheckout = ReturnUrls & {
  customerId: string;
  // Null when the client has no account yet.
  uid: string | null;
  // Set when the plan was set up from a project request rather than from the
  // client's account page.
  projectRequestId?: string;
  // Shown on Checkout, the client's invoices and the Stripe dashboard.
  planName: string;
  // Smallest currency unit (cents), before tax.
  monthlyAmount: number;
};

type SubscriptionRequestCheckout = {
  // Embedded Checkout has no cancel URL: the client just closes it.
  returnUrl: string;
  customerId: string;
  uid: string;
  subscriptionRequestId: string;
  // Set when the request was made from a project request, so the plan shows
  // on it too.
  projectRequestId?: string;
  // Subscriptions whose first payment failed; their completed Checkouts
  // don't block a retry.
  failedSubscriptionIds: readonly string[];
  // The monthly service it starts, billed on that service's own product.
  // Missing for a plan the admin named and priced.
  plan?: OfferedPlanId;
  // Shown on Checkout, the client's invoices and the Stripe dashboard.
  planName: string;
  // Smallest currency unit (cents), before tax.
  monthlyAmount: number;
  // False when the client would rather pay an emailed invoice each month.
  // Checkout always takes the first payment either way.
  autoPay: boolean;
};

export type ServiceEnd = {
  subscriptionId: string;
  // The end of the paid month, as the client saw it when they confirmed.
  endsOn: Date;
};

export type PlanCancellation = ServiceEnd & {
  // Set when the client cancels ads management.
  adsAfterEnd?: AdsAfterEnd;
};

export type AutoPayChange = { subscriptionId: string; autoPay: boolean };

// What a stored payment knows about its Stripe charge: Checkout payments
// carry their PaymentIntent, plan charges their invoice.
export type ReceiptSource = {
  paymentIntentId: string | null;
  invoiceId: string | null;
};

type CheckoutLookup = { sessionId: string; customerId: string };

// A Checkout started for a project request, and where it got to.
export type ProjectRequestCheckout = {
  id: string;
  status: Stripe.Checkout.Session.Status | null;
};

// The metadata key a portal request's Checkouts carry its id under.
export type PortalRequestKind = "paymentRequestId" | "subscriptionRequestId";

// The portal request a completed Checkout was for, read from its metadata.
export type CompletedCheckout = {
  paymentRequestId?: string;
  subscriptionRequestId?: string;
  // The plan a subscription Checkout started, so a page can tell one whose
  // first payment later failed.
  subscriptionId?: string;
};

export type MonthlyPlanAmountChange = {
  subscriptionId: string;
  // Smallest currency unit (cents), before tax.
  monthlyAmount: number;
};

// Opens the Customer Portal on one task instead of its home page.
export type PortalFlow = "payment_method_update";

type PortalSession = {
  customerId: string;
  returnUrl: string;
  flow?: PortalFlow;
};

type SubscriptionEnd = { subscriptionId: string; endsAt: Date };

export type SubscriptionBillingEvent = Extract<
  BillingEvent,
  { kind: "subscription" }
>;

const isCustomPlanEvent = (
  event: BillingEvent,
): event is SubscriptionBillingEvent =>
  event.kind === "subscription" && event.subscription.plan === customPlanId;

// The Terms give invoices 15 days, so a client paying by hand gets the same.
const manualPayDaysUntilDue = 15;

// Checkouts made before clients could choose had auto pay, the default.
const autoPayOfCheckout = (session: Stripe.Checkout.Session) =>
  session.metadata?.autoPay !== autoPayMetadataValue(false);

// Takes Stripe's own status, which can be newer than the ones stored here.
const isSubscriptionOpen = (status: Stripe.Subscription.Status) =>
  status !== "canceled" && status !== "incomplete_expired";

const isMissingResource = (error: unknown) =>
  error instanceof Stripe.errors.StripeInvalidRequestError &&
  error.code === "resource_missing";

// Stripe's page maximum, so a backfill makes as few calls as it can.
const subscriptionPageSize = 100;

// A payment Stripe holds as paid, read to link it to one the studio
// recorded.
export type StripePaymentRecord = {
  // The id this app's webhook stores the payment under (its Checkout
  // Session or invoice), or the PaymentIntent's own when no webhook would.
  paymentId: string;
  paymentIntentId: string | null;
  invoiceId: string | null;
  customerId: string | null;
  amount: number;
  currency: string;
  paidAt: Date;
};

export type StripePaymentLookup =
  | { status: "paid"; payment: StripePaymentRecord }
  // Stripe doesn't know it, it isn't paid, it was refunded in full, or it
  // has no receipt this app can find.
  | { status: "missing" | "unpaid" | "refunded" | "no-receipt" };

const fromUnixSeconds = (seconds: number) => new Date(seconds * 1000);

const lookupOf = (
  status: Exclude<StripePaymentLookup["status"], "paid">,
): StripePaymentLookup => ({ status });

export type ParsedWebhookEvent = {
  id: string;
  type: string;
  createdAt: Date;
  billingEvent: BillingEvent;
};

type StripeGatewayDependencies = {
  stripe: StripeApi;
  // Read on use, so a missing secret only breaks the webhook.
  webhookSecret: () => string;
  now: () => Date;
  // Stripe Tax must be set up in the dashboard before this is turned on, or
  // Checkout refuses to start.
  automaticTax: boolean;
};

// Two years of monthly invoices.
const recentInvoiceLimit = 24;
// Stripe's page maximum; a client never has anywhere near this many unpaid.
const openInvoiceLimit = 100;

// Drafts can still change, so clients only see invoices Stripe has finalized.
const listedInvoiceStatuses: readonly InvoiceStatus[] = [
  "open",
  "paid",
  "uncollectible",
  "void",
];

type ListedStripeInvoice = Stripe.Invoice & { status: InvoiceStatus };

const isListedInvoice = (
  invoice: Stripe.Invoice,
): invoice is ListedStripeInvoice =>
  listedInvoiceStatuses.some((listed) => listed === invoice.status);

const toInvoice = (invoice: ListedStripeInvoice): Invoice => ({
  id: invoice.id,
  number: invoice.number,
  status: invoice.status,
  total: invoice.total,
  currency: invoice.currency,
  createdAt: new Date(invoice.created * 1000),
  pdfUrl: invoice.invoice_pdf ?? null,
  payUrl:
    invoice.status === "open" ? (invoice.hosted_invoice_url ?? null) : null,
});

// Stripe's shortest allowed Checkout lifetime, used as the dedupe window.
const embeddedCheckoutWindowSeconds = 30 * 60;

// Calls in the same window share an idempotency key, so two tabs clicking
// Subscribe at once get one Checkout instead of two subscriptions. The
// expiry is derived from the window too, because a replayed key must send
// identical parameters; it lands 30 to 60 minutes out.
const embeddedCheckoutWindow = (now: Date) => {
  const index = Math.floor(
    now.getTime() / 1000 / embeddedCheckoutWindowSeconds,
  );
  return {
    index,
    expiresAt: (index + 2) * embeddedCheckoutWindowSeconds,
  };
};

const toEmbeddedCheckout = ({
  id,
  client_secret: clientSecret,
}: Stripe.Checkout.Session): EmbeddedCheckout => {
  if (!clientSecret) {
    throw new Error(`Checkout Session ${id} has no client secret.`);
  }
  return { id, clientSecret };
};

// Exclusive: tax, where it applies, is added on top of the admin's amount.
const inlineTaxBehavior = "exclusive";

const toCheckoutPriceLine = ({
  description,
  amount,
}: CheckoutLineItem): Stripe.Checkout.SessionCreateParams.LineItem => ({
  quantity: 1,
  price_data: {
    currency: billingCurrency,
    unit_amount: amount,
    tax_behavior: inlineTaxBehavior,
    product_data: serviceLineProductData(description),
  },
});

// One-time Checkouts issue a paid invoice too, so every payment has a PDF
// the client can keep for their taxes, like a monthly plan charge does.
const paymentInvoiceCreation = (
  description: string,
  owner: Stripe.MetadataParam,
): Pick<Stripe.Checkout.SessionCreateParams, "invoice_creation"> => ({
  invoice_creation: {
    enabled: true,
    invoice_data: {
      description,
      metadata: { ...owner, ...checkoutInvoiceMetadata },
    },
  },
});

// Hosted sessions from before the switch to embedded can't be mounted.
const isMountable = (session: Stripe.Checkout.Session) =>
  session.ui_mode === "embedded_page" && Boolean(session.client_secret);

const toCheckoutLink = ({ id, url }: Stripe.Checkout.Session): CheckoutLink => {
  if (!url) {
    throw new Error(`Checkout Session ${id} has no hosted URL.`);
  }
  return { id, url };
};

export const createStripeGateway = ({
  stripe,
  webhookSecret,
  now,
  automaticTax,
}: StripeGatewayDependencies) => {
  // Checkout collects the billing address Stripe Tax needs and saves it on
  // the customer, so renewals are taxed the same way.
  const taxParams: Pick<
    Stripe.Checkout.SessionCreateParams,
    "automatic_tax" | "customer_update"
  > = automaticTax
    ? {
        automatic_tax: { enabled: true },
        customer_update: { address: "auto", name: "auto" },
      }
    : {};

  const findPriceIds = async (lookupKeys: string[]): Promise<string[]> => {
    const { data: prices } = await stripe.prices.list({
      lookup_keys: lookupKeys,
      active: true,
    });
    const priceIdByLookupKey = new Map(
      prices.map((price) => [price.lookup_key, price.id]),
    );

    const priceIds = lookupKeys.flatMap((key) => {
      const priceId = priceIdByLookupKey.get(key);
      return priceId ? [priceId] : [];
    });
    if (priceIds.length < lookupKeys.length) {
      throw new CatalogPriceMissingError(
        lookupKeys.filter((key) => !priceIdByLookupKey.has(key)),
      );
    }
    return priceIds;
  };

  // The idempotency key makes a retried or doubled request return the same
  // customer instead of creating a second one.
  const createCustomer = async ({
    uid,
    email,
    name,
  }: NewCustomer): Promise<string> => {
    const customer = await stripe.customers.create(
      { email, ...(name && { name }), metadata: { uid } },
      { idempotencyKey: `customer-${uid}` },
    );
    return customer.id;
  };

  // For clients billed from a project request before they have an account.
  const createRequestCustomer = async ({
    projectRequestId,
    email,
    name,
  }: NewRequestCustomer): Promise<string> => {
    const customer = await stripe.customers.create(
      { email, name, metadata: { projectRequestId } },
      { idempotencyKey: `customer-request-${projectRequestId}` },
    );
    return customer.id;
  };

  const findOpenPlanCheckout = async (
    customerId: string,
    plan: CatalogPlanId,
  ) => {
    const { data: openSessions } = await stripe.checkout.sessions.list({
      customer: customerId,
      status: "open",
    });
    // A plan request's Checkout carries its own price, so it isn't this one.
    return openSessions.find(
      (session) =>
        session.metadata?.plan === plan &&
        !session.metadata.subscriptionRequestId &&
        isMountable(session),
    );
  };

  // An unfinished Checkout for the same plan is reused, so a second tab can't
  // start a second subscription. The uid rides on the subscription so its
  // webhooks can find the owner.
  const createSubscriptionCheckout = async ({
    customerId,
    uid,
    plan,
    purchaseNumber,
    returnUrl,
  }: SubscriptionCheckout): Promise<EmbeddedCheckout> => {
    const openCheckout = await findOpenPlanCheckout(customerId, plan);
    if (openCheckout) return toEmbeddedCheckout(openCheckout);

    const priceIds = await findPriceIds(checkoutLookupKeysFor(plan));
    const metadata = { uid, plan };
    const checkoutWindow = embeddedCheckoutWindow(now());

    const session = await stripe.checkout.sessions.create(
      {
        mode: "subscription",
        ui_mode: "embedded_page",
        customer: customerId,
        client_reference_id: uid,
        line_items: priceIds.map((price) => ({ price, quantity: 1 })),
        metadata,
        subscription_data: { metadata },
        ...taxParams,
        return_url: returnUrl,
        expires_at: checkoutWindow.expiresAt,
      },
      {
        // Prefixed so a replay never collides with an older hosted session.
        idempotencyKey: `embedded-plan-checkout-${uid}-${plan}-${purchaseNumber}-${checkoutWindow.index}`,
      },
    );
    return toEmbeddedCheckout(session);
  };

  // Stripe's page maximum, so few calls are needed.
  const checkoutPageSize = 100;

  // Every Checkout the customer has started, across all pages. Attempts are
  // counted from this list, so missing an old one would reuse its
  // idempotency key and could hide a completed payment.
  const listCustomerCheckouts = async (
    customerId: string,
  ): Promise<Stripe.Checkout.Session[]> => {
    const sessions: Stripe.Checkout.Session[] = [];
    let startingAfter: string | undefined;
    for (;;) {
      const page = await stripe.checkout.sessions.list({
        customer: customerId,
        limit: checkoutPageSize,
        ...(startingAfter && { starting_after: startingAfter }),
      });
      sessions.push(...page.data);
      const last = page.data.at(-1);
      if (!page.has_more || !last) return sessions;
      startingAfter = last.id;
    }
  };

  // Every Checkout started for one portal request, found by the request id
  // its metadata carries under `metadataKey`.
  const findRequestCheckouts = async (
    customerId: string,
    metadataKey: PortalRequestKind,
    requestId: string,
  ) =>
    (await listCustomerCheckouts(customerId)).filter(
      (session) => session.metadata?.[metadataKey] === requestId,
    );

  // A request is paid at most once: an open Checkout is handed back, and a
  // completed one (its webhook still on the way) stops a second charge,
  // unless its bank debit already failed.
  //
  // Each attempt is keyed by how many came before it, so two tabs clicking
  // Pay at once send the same key and get one session. The key moves on only
  // once the earlier session has ended (expired or failed). Sessions keep
  // Stripe's default 24 hour lifetime, so a replayed key sends identical
  // parameters.
  const createPaymentRequestCheckout = async ({
    customerId,
    uid,
    paymentRequestId,
    projectRequestId,
    failedSessionIds,
    description,
    items,
    returnUrl,
  }: PaymentRequestCheckout): Promise<EmbeddedCheckout> => {
    const earlier = await findRequestCheckouts(
      customerId,
      "paymentRequestId",
      paymentRequestId,
    );
    const completed = earlier.find(
      ({ id, status }) =>
        status === "complete" && !failedSessionIds.includes(id),
    );
    if (completed) throw new CheckoutAlreadyCompletedError(completed.id);
    const open = earlier.find(
      (session) => session.status === "open" && isMountable(session),
    );
    if (open) return toEmbeddedCheckout(open);

    const owner = {
      uid,
      paymentRequestId,
      ...(projectRequestId && { projectRequestId }),
    };
    const session = await stripe.checkout.sessions.create(
      {
        mode: "payment",
        ui_mode: "embedded_page",
        customer: customerId,
        client_reference_id: uid,
        line_items: items.map(toCheckoutPriceLine),
        metadata: { ...owner, description },
        payment_intent_data: { description, metadata: owner },
        ...paymentInvoiceCreation(description, owner),
        ...taxParams,
        return_url: returnUrl,
      },
      {
        idempotencyKey: `payment-request-checkout-${paymentRequestId}-${earlier.length + 1}`,
      },
    );
    return toEmbeddedCheckout(session);
  };

  const createPaymentCheckout = async ({
    customerId,
    uid,
    projectRequestId,
    description,
    lineItems,
    successUrl,
    cancelUrl,
  }: PaymentCheckout): Promise<CheckoutLink> => {
    // Stripe rejects empty metadata values, so unknown owners are left out.
    const owner = {
      ...(uid && { uid }),
      ...(projectRequestId && { projectRequestId }),
    };
    const session = await stripe.checkout.sessions.create({
      mode: "payment",
      customer: customerId,
      ...(uid && { client_reference_id: uid }),
      line_items: lineItems.map(toCheckoutPriceLine),
      metadata: { ...owner, description },
      payment_intent_data: { description, metadata: owner },
      ...paymentInvoiceCreation(description, owner),
      ...taxParams,
      success_url: successUrl,
      cancel_url: cancelUrl,
    });
    return toCheckoutLink(session);
  };

  // The price is created inline on the subscription, so each client can pay
  // a different amount without adding to the catalog. Checkout saves the
  // card as the subscription's default, so later months charge it.
  const monthlyPlanLineItems = (
    planName: string,
    monthlyAmount: number,
    plan?: OfferedPlanId,
  ): Stripe.Checkout.SessionCreateParams.LineItem[] => [
    {
      quantity: 1,
      price_data: {
        currency: billingCurrency,
        unit_amount: monthlyAmount,
        recurring: { interval: "month" },
        tax_behavior: inlineTaxBehavior,
        // A service's own product tells the webhook which service runs.
        ...(plan
          ? { product: catalogPlans[plan].product.id }
          : { product_data: serviceLineProductData(planName) }),
      },
    },
  ];

  const createMonthlyPlanCheckout = async ({
    customerId,
    uid,
    projectRequestId,
    planName,
    monthlyAmount,
    successUrl,
    cancelUrl,
  }: MonthlyPlanCheckout): Promise<CheckoutLink> => {
    const metadata = {
      ...(uid && { uid }),
      ...(projectRequestId && { projectRequestId }),
      plan: customPlanId,
      planName,
    };
    const session = await stripe.checkout.sessions.create({
      mode: "subscription",
      customer: customerId,
      ...(uid && { client_reference_id: uid }),
      line_items: monthlyPlanLineItems(planName, monthlyAmount),
      metadata,
      subscription_data: { metadata },
      ...taxParams,
      success_url: successUrl,
      cancel_url: cancelUrl,
    });
    return toCheckoutLink(session);
  };

  // Every Checkout a customer started for a project request, whatever its
  // status, so one pass finds both the links still payable and any already
  // paid whose webhook hasn't landed.
  const listProjectRequestCheckouts = async (
    customerId: string,
    projectRequestId: string,
  ): Promise<ProjectRequestCheckout[]> =>
    (await listCustomerCheckouts(customerId))
      .filter(
        (session) => session.metadata?.projectRequestId === projectRequestId,
      )
      .map(({ id, status }) => ({ id, status }));

  // Every Checkout the client started for a portal request, whatever its
  // status, so an admin edit can tell whether one is open or completed.
  const listPortalRequestCheckouts = async (
    customerId: string,
    metadataKey: PortalRequestKind,
    requestId: string,
  ): Promise<ProjectRequestCheckout[]> =>
    (await findRequestCheckouts(customerId, metadataKey, requestId)).map(
      ({ id, status }) => ({ id, status }),
    );

  const expireCheckout = async (sessionId: string): Promise<void> => {
    await stripe.checkout.sessions.expire(sessionId);
  };

  // Stripe refuses to expire a completed Checkout, so one the client just
  // finished in another tab is reported as a plan on its way instead.
  const expireUnlessCompleted = async (sessionId: string) => {
    const { status } = await stripe.checkout.sessions.retrieve(sessionId);
    if (status === "complete") {
      throw new CheckoutAlreadyCompletedError(sessionId);
    }
    await stripe.checkout.sessions.expire(sessionId);
  };

  // A session id edited in the URL is simply not found, not an outage.
  const retrieveCheckoutIfExists = async (sessionId: string) => {
    try {
      return await stripe.checkout.sessions.retrieve(sessionId);
    } catch (error) {
      if (isMissingResource(error)) return null;
      throw error;
    }
  };

  // Another customer's or an unfinished Checkout is ignored: the session id
  // comes back in the return URL, so it can't be taken on trust.
  const findCompletedCheckout = async ({
    sessionId,
    customerId,
  }: CheckoutLookup): Promise<CompletedCheckout | null> => {
    const session = await retrieveCheckoutIfExists(sessionId);
    if (session?.status !== "complete") return null;
    if (idOf(session.customer) !== customerId) return null;
    const paymentRequestId = session.metadata?.paymentRequestId;
    const subscriptionRequestId = session.metadata?.subscriptionRequestId;
    const subscriptionId = idOf(session.subscription ?? null);
    return {
      ...(paymentRequestId && { paymentRequestId }),
      ...(subscriptionRequestId && { subscriptionRequestId }),
      ...(subscriptionId && { subscriptionId }),
    };
  };

  // Like a payment request, a plan request starts at most one subscription:
  // an open Checkout is handed back, and a completed one (its webhook still
  // on the way) blocks a second, unless its first payment already failed.
  // Attempts are keyed by how many came before, so two tabs share one.
  const createSubscriptionRequestCheckout = async ({
    customerId,
    uid,
    subscriptionRequestId,
    projectRequestId,
    failedSubscriptionIds,
    plan,
    planName,
    monthlyAmount,
    autoPay,
    returnUrl,
  }: SubscriptionRequestCheckout): Promise<EmbeddedCheckout> => {
    const earlier = await findRequestCheckouts(
      customerId,
      "subscriptionRequestId",
      subscriptionRequestId,
    );
    const blocksNewAttempt = (session: Stripe.Checkout.Session) => {
      if (session.status !== "complete") return false;
      const subscriptionId = idOf(session.subscription);
      return !subscriptionId || !failedSubscriptionIds.includes(subscriptionId);
    };
    const completed = earlier.find(blocksNewAttempt);
    if (completed) throw new CheckoutAlreadyCompletedError(completed.id);
    const open = earlier.find(
      (session) => session.status === "open" && isMountable(session),
    );
    if (open && autoPayOfCheckout(open) === autoPay) {
      return toEmbeddedCheckout(open);
    }
    // The client changed their auto pay choice. Expiring the old Checkout
    // first keeps one open at a time, so the request can't start two plans.
    if (open) await expireUnlessCompleted(open.id);

    const metadata = {
      uid,
      ...(projectRequestId && { projectRequestId }),
      plan: plan ?? customPlanId,
      planName,
      subscriptionRequestId,
      autoPay: autoPayMetadataValue(autoPay),
    };
    const session = await stripe.checkout.sessions.create(
      {
        mode: "subscription",
        ui_mode: "embedded_page",
        customer: customerId,
        client_reference_id: uid,
        line_items: monthlyPlanLineItems(planName, monthlyAmount, plan),
        metadata,
        subscription_data: { metadata },
        ...taxParams,
        return_url: returnUrl,
      },
      {
        idempotencyKey: `subscription-request-checkout-${subscriptionRequestId}-${earlier.length + 1}`,
      },
    );
    return toEmbeddedCheckout(session);
  };

  const findPlanItem = async (subscriptionId: string) => {
    const subscription = await stripe.subscriptions.retrieve(subscriptionId);
    const [item] = subscription.items.data;
    if (!item) {
      throw new Error(`Subscription ${subscriptionId} has no price to change.`);
    }
    // The price on it now is the hosting it moves to, not the plan's own.
    if (pendingHostingSwitchOf(subscription)) {
      throw new ServiceChangedError(subscriptionId);
    }
    const { product } = item.price;
    return {
      itemId: item.id,
      priceId: item.price.id,
      productId: typeof product === "string" ? product : product.id,
      currentAmount: item.price.unit_amount,
    };
  };

  // Swaps in a new monthly price on the same product, so invoices keep the
  // plan's name. No proration: the client has paid for the current month,
  // and the new amount applies from the next renewal.
  const changeMonthlyPlanAmount = async ({
    subscriptionId,
    monthlyAmount,
  }: MonthlyPlanAmountChange): Promise<void> => {
    const { itemId, priceId, productId, currentAmount } =
      await findPlanItem(subscriptionId);
    // Already applied, for example by an earlier attempt whose response was
    // lost: another update would only add an unused price.
    if (currentAmount === monthlyAmount) return;
    await stripe.subscriptions.update(
      subscriptionId,
      {
        items: [
          {
            id: itemId,
            price_data: {
              currency: billingCurrency,
              product: productId,
              unit_amount: monthlyAmount,
              recurring: { interval: "month" },
              tax_behavior: inlineTaxBehavior,
            },
          },
        ],
        proration_behavior: "none",
      },
      // Keyed on the current price too, so changing back to an earlier amount
      // isn't swallowed as a replay of that earlier change.
      { idempotencyKey: `plan-amount-${itemId}-${priceId}-${monthlyAmount}` },
    );
  };

  // The choice is kept in metadata too, so the webhook can tell it apart
  // from a plan Checkout just started, which always begins on auto pay.
  // Setting the same state twice is harmless, and an idempotency key would
  // replay an earlier toggle if the client switched back within a day.
  const setAutoPay = async ({
    subscriptionId,
    autoPay,
  }: AutoPayChange): Promise<void> => {
    const metadata = { autoPay: autoPayMetadataValue(autoPay) };
    await stripe.subscriptions.update(
      subscriptionId,
      autoPay
        ? { collection_method: "charge_automatically", metadata }
        : {
            collection_method: "send_invoice",
            days_until_due: manualPayDaysUntilDue,
            metadata,
          },
    );
  };

  // Reads the subscription as it is now rather than trusting a webhook's
  // copy: an older event must not undo a toggle the client made since.
  const syncAutoPayChoice = async (subscriptionId: string): Promise<void> => {
    const subscription = await stripe.subscriptions.retrieve(subscriptionId);
    const choice = autoPayChoiceOf(subscription);
    if (choice === undefined) return;
    if (!isSubscriptionRunning(subscription.status)) return;
    const paysAutomatically =
      subscription.collection_method === "charge_automatically";
    if (paysAutomatically === choice) return;

    await setAutoPay({ subscriptionId, autoPay: choice });
  };

  // Every custom plan Stripe holds, mapped like its webhook events, so plans
  // the app never stored can be backfilled.
  const listCustomPlanEvents = async (): Promise<
    SubscriptionBillingEvent[]
  > => {
    const events: SubscriptionBillingEvent[] = [];
    let startingAfter: string | undefined;
    for (;;) {
      const page = await stripe.subscriptions.list({
        status: "all",
        limit: subscriptionPageSize,
        ...(startingAfter && { starting_after: startingAfter }),
      });
      events.push(
        ...page.data
          .map(billingEventFromSubscription)
          .filter(isCustomPlanEvent),
      );
      const last = page.data.at(-1);
      if (!page.has_more || !last) return events;
      startingAfter = last.id;
    }
  };

  // Unpaid invoices are fetched on their own, so one older than the recent
  // page still shows with its Pay link.
  // Picks the billing page's wording: add a card, or update the saved one.
  const hasPaymentMethod = async (customerId: string): Promise<boolean> => {
    const { data } = await stripe.customers.listPaymentMethods(customerId, {
      limit: 1,
    });
    return data.length > 0;
  };

  const listInvoices = async (customerId: string): Promise<InvoiceHistory> => {
    const [recent, open] = await Promise.all([
      stripe.invoices.list({ customer: customerId, limit: recentInvoiceLimit }),
      stripe.invoices.list({
        customer: customerId,
        status: "open",
        limit: openInvoiceLimit,
      }),
    ]);
    const invoicesById = new Map(
      [...recent.data, ...open.data].map((invoice) => [invoice.id, invoice]),
    );
    const invoices = [...invoicesById.values()]
      .filter(isListedInvoice)
      .sort((a, b) => b.created - a.created)
      .map(toInvoice);
    return { invoices, hasOlderInvoices: recent.has_more };
  };

  const receiptOfCharge = async (chargeId: string): Promise<string | null> =>
    (await stripe.charges.retrieve(chargeId)).receipt_url;

  const receiptOfPaymentIntent = async (
    paymentIntentId: string,
  ): Promise<string | null> => {
    const { latest_charge: charge } = await stripe.paymentIntents.retrieve(
      paymentIntentId,
      { expand: ["latest_charge"] },
    );
    if (charge === null) return null;
    return typeof charge === "string"
      ? receiptOfCharge(charge)
      : charge.receipt_url;
  };

  // An invoice is paid through a PaymentIntent, or by a bare charge for
  // older ones.
  const receiptOfInvoice = async (
    invoiceId: string,
  ): Promise<string | null> => {
    const { data } = await stripe.invoicePayments.list({
      invoice: invoiceId,
      status: "paid",
    });
    const payment = data[0]?.payment;
    const paymentIntentId = idOf(payment?.payment_intent ?? null);
    if (paymentIntentId) return receiptOfPaymentIntent(paymentIntentId);
    const chargeId = idOf(payment?.charge ?? null);
    return chargeId ? receiptOfCharge(chargeId) : null;
  };

  // Stripe's hosted receipt, which offers the PDF download. Read live, so
  // payments recorded before receipts were offered have one too.
  const findReceiptUrl = async ({
    paymentIntentId,
    invoiceId,
  }: ReceiptSource): Promise<string | null> => {
    if (paymentIntentId) return receiptOfPaymentIntent(paymentIntentId);
    if (invoiceId) return receiptOfInvoice(invoiceId);
    return null;
  };

  const checkoutSessionOf = async (
    paymentIntentId: string,
  ): Promise<string | null> => {
    const { data } = await stripe.checkout.sessions.list({
      payment_intent: paymentIntentId,
      limit: 1,
    });
    return data[0]?.id ?? null;
  };

  const invoicePaidBy = async (
    paymentIntentId: string,
  ): Promise<string | null> => {
    const { data } = await stripe.invoicePayments.list({
      payment: { type: "payment_intent", payment_intent: paymentIntentId },
      limit: 1,
    });
    return idOf(data[0]?.invoice ?? null);
  };

  // `invoiceId` is the invoice the admin gave, when the PaymentIntent was
  // reached through it.
  const paymentIntentRecord = async (
    paymentIntentId: string,
    invoiceId: string | null,
  ): Promise<StripePaymentLookup> => {
    const intent = await stripe.paymentIntents.retrieve(paymentIntentId, {
      expand: ["latest_charge"],
    });
    if (intent.status !== "succeeded") return lookupOf("unpaid");
    const charge =
      typeof intent.latest_charge === "object" ? intent.latest_charge : null;
    if (charge?.refunded) return lookupOf("refunded");

    const sessionId = await checkoutSessionOf(intent.id);
    const paidInvoiceId =
      invoiceId ?? (sessionId ? null : await invoicePaidBy(intent.id));
    // One installment still claims its whole invoice, so it is read as the
    // invoice, the same as when the admin gives the invoice's own ID.
    if (paidInvoiceId && !invoiceId) return invoiceRecord(paidInvoiceId);
    return {
      status: "paid",
      payment: {
        paymentId: sessionId ?? paidInvoiceId ?? intent.id,
        paymentIntentId: intent.id,
        invoiceId: paidInvoiceId,
        customerId: idOf(intent.customer),
        amount: intent.amount_received,
        currency: intent.currency,
        paidAt: fromUnixSeconds(charge?.created ?? intent.created),
      },
    };
  };

  // Older invoices were paid by a bare charge; one marked paid outside
  // Stripe has no payment, so no receipt.
  const invoiceRecord = async (
    invoiceId: string,
  ): Promise<StripePaymentLookup> => {
    const invoice = await stripe.invoices.retrieve(invoiceId);
    if (invoice.status !== "paid") return lookupOf("unpaid");
    const { data } = await stripe.invoicePayments.list({
      invoice: invoice.id,
      status: "paid",
    });
    // An invoice paid in installments is still credited in full.
    const invoiceTotals = {
      customerId: idOf(invoice.customer),
      amount: invoice.amount_paid,
      currency: invoice.currency,
      paidAt: fromUnixSeconds(
        invoice.status_transitions.paid_at ?? invoice.created,
      ),
    };
    const payment = data[0]?.payment;
    const paymentIntentId = idOf(payment?.payment_intent ?? null);
    if (paymentIntentId) {
      const lookup = await paymentIntentRecord(paymentIntentId, invoice.id);
      return lookup.status === "paid"
        ? { status: "paid", payment: { ...lookup.payment, ...invoiceTotals } }
        : lookup;
    }
    const chargeId = idOf(payment?.charge ?? null);
    if (!chargeId) return lookupOf("no-receipt");
    if ((await stripe.charges.retrieve(chargeId)).refunded) {
      return lookupOf("refunded");
    }
    return {
      status: "paid",
      payment: {
        paymentId: invoice.id,
        paymentIntentId: null,
        invoiceId: invoice.id,
        ...invoiceTotals,
      },
    };
  };

  // Receipts are found through a PaymentIntent or invoice, so a bare charge
  // can't be linked by itself.
  const chargeRecord = async (
    chargeId: string,
  ): Promise<StripePaymentLookup> => {
    const paymentIntentId = idOf(
      (await stripe.charges.retrieve(chargeId)).payment_intent,
    );
    return paymentIntentId
      ? paymentIntentRecord(paymentIntentId, null)
      : lookupOf("no-receipt");
  };

  const recordOf = (reference: string): Promise<StripePaymentLookup> => {
    if (reference.startsWith("in_")) return invoiceRecord(reference);
    if (reference.startsWith("ch_")) return chargeRecord(reference);
    return paymentIntentRecord(reference, null);
  };

  // Read straight from Stripe rather than a webhook: the admin only names
  // the payment, and its status and amount are Stripe's.
  const findPaidPayment = async (
    reference: string,
  ): Promise<StripePaymentLookup> => {
    try {
      return await recordOf(reference);
    } catch (error) {
      if (isMissingResource(error)) return lookupOf("missing");
      throw error;
    }
  };

  const flowData = (
    flow: PortalFlow,
    returnUrl: string,
  ): Stripe.BillingPortal.SessionCreateParams.FlowData => ({
    type: flow,
    after_completion: {
      type: "redirect",
      redirect: { return_url: returnUrl },
    },
  });

  const createPortalSession = async ({
    customerId,
    returnUrl,
    flow,
  }: PortalSession): Promise<string> => {
    const session = await stripe.billingPortal.sessions.create({
      customer: customerId,
      return_url: returnUrl,
      ...(flow && { flow_data: flowData(flow, returnUrl) }),
    });
    return session.url;
  };

  // No proration: the client has paid for every month up to the end.
  const endSubscriptionAt = async ({
    subscriptionId,
    endsAt,
  }: SubscriptionEnd): Promise<void> => {
    const cancelAt = Math.floor(endsAt.getTime() / 1000);
    await stripe.subscriptions.update(
      subscriptionId,
      { cancel_at: cancelAt, proration_behavior: "none" },
      { idempotencyKey: `end-term-${subscriptionId}-${cancelAt}` },
    );
  };

  const singleItemOf = ({ id, items }: Stripe.Subscription) => {
    const [item] = items.data;
    if (!item) throw new Error(`Subscription ${id} has no monthly price.`);
    return item;
  };

  const endsWithThisPeriod = (subscription: Stripe.Subscription): boolean =>
    subscription.cancel_at !== null &&
    subscription.cancel_at <= singleItemOf(subscription).current_period_end;

  // A page left open past a renewal still promises the old date, after another
  // month has been charged.
  const retrieveEndingOn = async ({
    subscriptionId,
    endsOn,
  }: ServiceEnd): Promise<Stripe.Subscription> => {
    const subscription = await stripe.subscriptions.retrieve(subscriptionId);
    const { current_period_end: periodEnd } = singleItemOf(subscription);
    if (periodEnd * 1000 !== endsOn.getTime()) {
      throw new ServiceChangedError(subscriptionId);
    }
    return subscription;
  };

  // Canceling and undoing read the subscription as it is now: the stored
  // plan trails by a webhook, and a client may change their mind in between.
  // Asking for the same end twice is fine. A different one is refused, never
  // dropped: the client would be told something that isn't happening.
  //
  // Ends with the period the client has paid for, so there's nothing to
  // prorate or refund. Stripe confirms it through the webhook.
  const cancelAtPeriodEnd = async ({
    adsAfterEnd,
    ...end
  }: PlanCancellation): Promise<void> => {
    const { subscriptionId } = end;
    const subscription = await retrieveEndingOn(end);
    if (pendingHostingSwitchOf(subscription)) {
      throw new ServiceChangedError(subscriptionId);
    }
    if (endsWithThisPeriod(subscription)) {
      if (subscription.metadata.adsAfterEnd === adsAfterEnd) return;
      throw new ServiceChangedError(subscriptionId);
    }
    await stripe.subscriptions.update(subscriptionId, {
      cancel_at: "min_period_end",
      proration_behavior: "none",
      metadata: clientCancellationMetadata({
        endsAt: singleItemOf(subscription).current_period_end,
        previousEnd: subscription.cancel_at,
        ...(adsAfterEnd && { adsAfterEnd }),
      }),
    });
  };

  const catalogPriceChange = (
    itemId: string,
    plan: CatalogPlanId,
    monthlyAmount: number,
  ): Pick<Stripe.SubscriptionUpdateParams, "items" | "proration_behavior"> => ({
    items: [
      {
        id: itemId,
        price_data: {
          currency: billingCurrency,
          product: catalogPlans[plan].product.id,
          unit_amount: monthlyAmount,
          recurring: { interval: "month" },
          tax_behavior: inlineTaxBehavior,
        },
      },
    ],
    // The month is paid for, so the new price starts with the next one.
    proration_behavior: "none",
  });

  // Ends Care Pro but keeps the website online: the same subscription renews
  // as website hosting, so there's no second Checkout and no gap.
  const switchToHosting = async (end: ServiceEnd): Promise<void> => {
    const { subscriptionId } = end;
    const subscription = await retrieveEndingOn(end);
    if (pendingHostingSwitchOf(subscription)) return;
    if (endsWithThisPeriod(subscription)) {
      throw new ServiceChangedError(subscriptionId);
    }
    const item = singleItemOf(subscription);
    const previousPlan = planForProductId(idOf(item.price.product));
    if (previousPlan !== "care_pro" || item.price.unit_amount === null) {
      throw new Error(`Subscription ${subscriptionId} is not on Care Pro.`);
    }
    await stripe.subscriptions.update(subscriptionId, {
      ...catalogPriceChange(
        item.id,
        "website_hosting",
        catalogPlans.website_hosting.monthlyAmount,
      ),
      metadata: hostingSwitchMetadata({
        from: item.current_period_end,
        previousPlan,
        previousAmount: item.price.unit_amount,
      }),
    });
  };

  // Puts back an end that was scheduled before the client canceled. Stripe
  // refuses both ways of scheduling an end in one update, so otherwise only
  // the one in use is cleared.
  const withoutClientEnd = ({
    cancel_at_period_end: endsWithPeriod,
    metadata,
  }: Stripe.Subscription): Stripe.SubscriptionUpdateParams => {
    if (metadata.previousEnd) {
      return {
        cancel_at: Number(metadata.previousEnd),
        proration_behavior: "none",
      };
    }
    return endsWithPeriod ? { cancel_at_period_end: false } : { cancel_at: "" };
  };

  const undoCancellation = async (subscriptionId: string): Promise<void> => {
    const subscription = await stripe.subscriptions.retrieve(subscriptionId);
    if (!isSubscriptionOpen(subscription.status)) {
      throw new CancellationNotReversibleError(subscriptionId);
    }
    const hostingSwitch = pendingHostingSwitchOf(subscription);
    if (hostingSwitch) {
      await stripe.subscriptions.update(subscriptionId, {
        ...catalogPriceChange(
          singleItemOf(subscription).id,
          hostingSwitch.previousPlan,
          hostingSwitch.previousAmount,
        ),
        metadata: clearedCancellationMetadata,
      });
      return;
    }
    if (subscription.cancel_at === null) {
      // The hosting it switched to has already started.
      if (subscription.metadata.hostingFrom) {
        throw new CancellationNotReversibleError(subscriptionId);
      }
      return;
    }
    if (!isCanceledByClient(subscription)) {
      throw new CancellationNotReversibleError(subscriptionId);
    }
    await stripe.subscriptions.update(subscriptionId, {
      ...withoutClientEnd(subscription),
      metadata: clearedCancellationMetadata,
    });
  };

  const verifyEvent = (payload: string, signature: string): Stripe.Event => {
    try {
      return stripe.webhooks.constructEvent(
        payload,
        signature,
        webhookSecret(),
      );
    } catch (error) {
      if (error instanceof Stripe.errors.StripeSignatureVerificationError) {
        throw new WebhookSignatureError();
      }
      throw error;
    }
  };

  const parseWebhookEvent = (
    payload: string,
    signature: string,
  ): ParsedWebhookEvent => {
    const event = verifyEvent(payload, signature);
    return {
      id: event.id,
      type: event.type,
      createdAt: new Date(event.created * 1000),
      billingEvent: billingEventFromStripeEvent(event),
    };
  };

  return {
    createCustomer,
    createRequestCustomer,
    createSubscriptionCheckout,
    createPaymentRequestCheckout,
    createPaymentCheckout,
    createMonthlyPlanCheckout,
    createSubscriptionRequestCheckout,
    listProjectRequestCheckouts,
    listPortalRequestCheckouts,
    expireCheckout,
    changeMonthlyPlanAmount,
    setAutoPay,
    syncAutoPayChoice,
    listCustomPlanEvents,
    hasPaymentMethod,
    listInvoices,
    findReceiptUrl,
    findPaidPayment,
    findCompletedCheckout,
    createPortalSession,
    endSubscriptionAt,
    cancelAtPeriodEnd,
    switchToHosting,
    undoCancellation,
    parseWebhookEvent,
  };
};

export type StripeGateway = ReturnType<typeof createStripeGateway>;

export const getStripeGateway = (): StripeGateway =>
  createStripeGateway({
    stripe: getStripe(),
    webhookSecret: getStripeWebhookSecret,
    now: () => new Date(),
    automaticTax: getServerEnv().STRIPE_AUTOMATIC_TAX,
  });
