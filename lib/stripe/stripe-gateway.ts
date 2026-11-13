import "server-only";
import Stripe from "stripe";
import { billingCurrency, checkoutLookupKeysFor } from "@/lib/stripe/catalog";
import { getStripe, getStripeWebhookSecret } from "@/lib/stripe/client";
import {
  CatalogPriceMissingError,
  WebhookSignatureError,
} from "@/lib/stripe/errors";
import {
  billingEventFromStripeEvent,
  type BillingEvent,
} from "@/lib/stripe/webhook-events";
import type { SubscriptionPlan } from "@/lib/types/models";

// The slice of the SDK this app uses, so tests can fake it.
export type StripeApi = {
  customers: Pick<Stripe["customers"], "create">;
  prices: Pick<Stripe["prices"], "list">;
  checkout: {
    sessions: Pick<Stripe["checkout"]["sessions"], "list" | "create">;
  };
  subscriptions: Pick<Stripe["subscriptions"], "update">;
  billingPortal: {
    sessions: Pick<Stripe["billingPortal"]["sessions"], "create">;
  };
  // Async only: on Cloudflare Workers the SDK verifies with WebCrypto, and
  // the synchronous constructEvent throws there.
  webhooks: Pick<Stripe["webhooks"], "constructEventAsync">;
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
  plan: SubscriptionPlan;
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

type PaymentCheckout = ReturnUrls & {
  customerId: string;
  // Null when the client has no account yet.
  uid: string | null;
  projectRequestId?: string;
  description: string;
  // Smallest currency unit (cents).
  amount: number;
};

type PortalSession = { customerId: string; returnUrl: string };

type SubscriptionEnd = { subscriptionId: string; endsAt: Date };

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
};

// Stripe's shortest allowed Checkout lifetime, used as the dedupe window.
const planCheckoutWindowSeconds = 30 * 60;

// Calls in the same window share an idempotency key, so two tabs clicking
// Subscribe at once get one Checkout instead of two subscriptions. The
// expiry is derived from the window too, because a replayed key must send
// identical parameters; it lands 30 to 60 minutes out.
const planCheckoutWindow = (now: Date) => {
  const index = Math.floor(now.getTime() / 1000 / planCheckoutWindowSeconds);
  return {
    index,
    expiresAt: (index + 2) * planCheckoutWindowSeconds,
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
}: StripeGatewayDependencies) => {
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
    plan: SubscriptionPlan,
  ) => {
    const { data: openSessions } = await stripe.checkout.sessions.list({
      customer: customerId,
      status: "open",
    });
    // Hosted sessions from before the switch to embedded can't be mounted.
    return openSessions.find(
      (session) =>
        session.metadata?.plan === plan &&
        session.ui_mode === "embedded_page" &&
        Boolean(session.client_secret),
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
    const checkoutWindow = planCheckoutWindow(now());

    const session = await stripe.checkout.sessions.create(
      {
        mode: "subscription",
        ui_mode: "embedded_page",
        customer: customerId,
        client_reference_id: uid,
        line_items: priceIds.map((price) => ({ price, quantity: 1 })),
        metadata,
        subscription_data: { metadata },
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

  const createPaymentCheckout = async ({
    customerId,
    uid,
    projectRequestId,
    description,
    amount,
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
      line_items: [
        {
          quantity: 1,
          price_data: {
            currency: billingCurrency,
            unit_amount: amount,
            product_data: { name: description },
          },
        },
      ],
      metadata: { ...owner, description },
      payment_intent_data: { description, metadata: owner },
      success_url: successUrl,
      cancel_url: cancelUrl,
    });
    return toCheckoutLink(session);
  };

  const createPortalSession = async ({
    customerId,
    returnUrl,
  }: PortalSession): Promise<string> => {
    const session = await stripe.billingPortal.sessions.create({
      customer: customerId,
      return_url: returnUrl,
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

  const verifyEvent = async (
    payload: string,
    signature: string,
  ): Promise<Stripe.Event> => {
    try {
      return await stripe.webhooks.constructEventAsync(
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

  const parseWebhookEvent = async (
    payload: string,
    signature: string,
  ): Promise<ParsedWebhookEvent> => {
    const event = await verifyEvent(payload, signature);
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
    createPaymentCheckout,
    createPortalSession,
    endSubscriptionAt,
    parseWebhookEvent,
  };
};

export type StripeGateway = ReturnType<typeof createStripeGateway>;

export const getStripeGateway = (): StripeGateway =>
  createStripeGateway({
    stripe: getStripe(),
    webhookSecret: getStripeWebhookSecret,
    now: () => new Date(),
  });
