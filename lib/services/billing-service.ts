import "server-only";
import { clientEnv, getServerEnv } from "@/lib/env";
import { getAdminFirestore } from "@/lib/firebase/admin";
import {
  createSubscriptionsRepository,
  type SubscriptionsRepository,
} from "@/lib/repositories/subscriptions-repository";
import {
  createUsersRepository,
  type UsersRepository,
} from "@/lib/repositories/users-repository";
import { checkoutReturnHref, routes } from "@/lib/routes";
import { isTestModeSecretKey } from "@/lib/stripe/client";
import {
  getStripeGateway,
  type CheckoutLink,
  type StripeGateway,
} from "@/lib/stripe/stripe-gateway";
import type { SubscriptionPlan, User } from "@/lib/types/models";
import { isSubscriptionEnded } from "@/lib/validation/subscription";

export class BillingProfileNotFoundError extends Error {
  constructor(uid: string) {
    super(`User ${uid} has no profile to bill.`);
    this.name = "BillingProfileNotFoundError";
  }
}

export class AlreadySubscribedError extends Error {
  constructor(plan: SubscriptionPlan) {
    super(`The client already has the ${plan} plan.`);
    this.name = "AlreadySubscribedError";
  }
}

export class NoBillingAccountError extends Error {
  constructor() {
    super("The client has no Stripe customer yet.");
    this.name = "NoBillingAccountError";
  }
}

type BillingUrls = {
  checkoutSuccess: string;
  checkoutCancel: string;
  portalReturn: string;
};

type BillingServiceDependencies = {
  stripe: Pick<
    StripeGateway,
    | "createCustomer"
    | "createSubscriptionCheckout"
    | "createPaymentCheckout"
    | "createPortalSession"
  >;
  users: Pick<UsersRepository, "findById" | "setStripeCustomerId">;
  subscriptions: Pick<SubscriptionsRepository, "listByUid">;
  urls: BillingUrls;
};

type PlanCheckout = { uid: string; plan: SubscriptionPlan };

type PaymentCheckout = {
  uid: string;
  description: string;
  // Smallest currency unit (cents).
  amount: number;
};

export const createBillingService = ({
  stripe,
  users,
  subscriptions,
  urls,
}: BillingServiceDependencies) => {
  const findProfile = async (uid: string): Promise<User> => {
    const profile = await users.findById(uid);
    if (!profile) {
      throw new BillingProfileNotFoundError(uid);
    }
    return profile;
  };

  const ensureCustomerId = async (uid: string): Promise<string> => {
    const profile = await findProfile(uid);
    if (profile.stripeCustomerId) return profile.stripeCustomerId;

    const customerId = await stripe.createCustomer({
      uid,
      email: profile.email,
      name: profile.displayName,
    });
    await users.setStripeCustomerId(uid, customerId);
    return customerId;
  };

  // Returns which purchase of this plan the checkout would be: earlier ones
  // must all have ended, so a client never pays for the same plan twice.
  const nextPurchaseNumber = async ({
    uid,
    plan,
  }: PlanCheckout): Promise<number> => {
    const earlier = (await subscriptions.listByUid(uid)).filter(
      (subscription) => subscription.plan === plan,
    );
    if (earlier.some(({ status }) => !isSubscriptionEnded(status))) {
      throw new AlreadySubscribedError(plan);
    }
    return earlier.length + 1;
  };

  const checkoutReturnUrls = {
    successUrl: urls.checkoutSuccess,
    cancelUrl: urls.checkoutCancel,
  };

  const startPlanCheckout = async (
    checkout: PlanCheckout,
  ): Promise<CheckoutLink> => {
    const purchaseNumber = await nextPurchaseNumber(checkout);
    const customerId = await ensureCustomerId(checkout.uid);
    return stripe.createSubscriptionCheckout({
      ...checkout,
      purchaseNumber,
      customerId,
      ...checkoutReturnUrls,
    });
  };

  // Deposits and invoices: the admin flow decides the amount.
  const createPaymentCheckout = async (
    checkout: PaymentCheckout,
  ): Promise<CheckoutLink> => {
    const customerId = await ensureCustomerId(checkout.uid);
    return stripe.createPaymentCheckout({
      ...checkout,
      customerId,
      ...checkoutReturnUrls,
    });
  };

  const createPortalSession = async (uid: string): Promise<string> => {
    const { stripeCustomerId } = await findProfile(uid);
    if (!stripeCustomerId) {
      throw new NoBillingAccountError();
    }
    return stripe.createPortalSession({
      customerId: stripeCustomerId,
      returnUrl: urls.portalReturn,
    });
  };

  return { startPlanCheckout, createPaymentCheckout, createPortalSession };
};

export type BillingService = ReturnType<typeof createBillingService>;

const absoluteUrl = (path: string) =>
  new URL(path, clientEnv.NEXT_PUBLIC_SITE_URL).toString();

export const getBillingService = (): BillingService => {
  const db = getAdminFirestore();
  return createBillingService({
    stripe: getStripeGateway(),
    users: createUsersRepository(db),
    subscriptions: createSubscriptionsRepository(db),
    urls: {
      checkoutSuccess: absoluteUrl(checkoutReturnHref("success")),
      checkoutCancel: absoluteUrl(checkoutReturnHref("canceled")),
      portalReturn: absoluteUrl(routes.portalBilling),
    },
  });
};

// Reads only the key's prefix and needs no Stripe client, so pages can call
// it during render even while billing is unconfigured.
export const isBillingTestMode = (): boolean =>
  isTestModeSecretKey(getServerEnv().STRIPE_SECRET_KEY);
