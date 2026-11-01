import type { SubscriptionPlan } from "@/lib/types/models";
import { subscriptionPlans } from "@/lib/validation/subscription";

// Prices are found by lookup key, never by id, so the same code works against
// any Stripe account that `npm run stripe:seed` has populated.
export const billingCurrency = "usd";

export type CatalogProduct = {
  // Fixed ids let the seed script find its products again on every run.
  id: string;
  name: string;
  description: string;
};

export type CatalogPlan = {
  product: CatalogProduct;
  monthlyAmount: number;
  setupFeeAmount?: number;
};

export type CatalogPrice = {
  lookupKey: string;
  product: CatalogProduct;
  // Smallest currency unit (cents).
  unitAmount: number;
  // Undefined for one-time prices.
  interval?: "month";
};

export const catalogPlans: Record<SubscriptionPlan, CatalogPlan> = {
  care_essential: {
    product: {
      id: "studio_artemis_care_essential",
      name: "Care Essential",
      description: "Hosting, updates and backups.",
    },
    monthlyAmount: 14900,
  },
  care_pro: {
    product: {
      id: "studio_artemis_care_pro",
      name: "Care Pro",
      description: "Care Essential plus monthly dev hours and reports.",
    },
    monthlyAmount: 44900,
  },
  ai_assistant: {
    product: {
      id: "studio_artemis_ai_assistant",
      name: "AI Assistant",
      description: "A phone or chat assistant trained on your business.",
    },
    monthlyAmount: 24900,
    setupFeeAmount: 150000,
  },
};

const setupFeeLookupKey = (plan: SubscriptionPlan) => `${plan}_setup`;

const pricesForPlan = (plan: SubscriptionPlan): CatalogPrice[] => {
  const { product, monthlyAmount, setupFeeAmount } = catalogPlans[plan];
  const monthly: CatalogPrice = {
    lookupKey: plan,
    product,
    unitAmount: monthlyAmount,
    interval: "month",
  };
  if (setupFeeAmount === undefined) return [monthly];

  const setupFee: CatalogPrice = {
    lookupKey: setupFeeLookupKey(plan),
    product,
    unitAmount: setupFeeAmount,
  };
  return [monthly, setupFee];
};

export const catalogPrices: readonly CatalogPrice[] =
  subscriptionPlans.flatMap(pricesForPlan);

// One-time setup fees ride along on the first invoice of the subscription.
export const checkoutLookupKeysFor = (plan: SubscriptionPlan): string[] =>
  pricesForPlan(plan).map(({ lookupKey }) => lookupKey);

// The monthly price's lookup key is the plan id itself.
export const planForLookupKey = (
  lookupKey: string | null,
): SubscriptionPlan | undefined =>
  subscriptionPlans.find((plan) => plan === lookupKey);
