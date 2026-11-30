import type { CatalogPlanId, SubscriptionPlan } from "@/lib/types/models";
import type { LineItemCategory } from "@/lib/validation/line-item-category";
import {
  catalogPlanIds,
  customPlanId,
  toCatalogPlanId,
} from "@/lib/validation/subscription";

// Prices are found by lookup key, never by id, so the same code works against
// any Stripe account that `npm run stripe:seed` has populated.
export const billingCurrency = "usd";

export type CatalogProduct = {
  // Fixed ids let the seed script find its products again on every run.
  id: string;
  name: string;
  description: string;
  // What the plan bills for, which sets its tax code. Every catalog plan is
  // a service the studio runs; nothing in the catalog transfers software.
  category: LineItemCategory;
};

export type CatalogPlan = {
  product: CatalogProduct;
  // Smallest currency unit (cents).
  monthlyAmount: number;
  // Set for plans that stop billing after a fixed number of monthly payments.
  termMonths?: number;
};

export type CatalogPrice = {
  lookupKey: string;
  product: CatalogProduct;
  // Smallest currency unit (cents).
  unitAmount: number;
  interval: "month";
};

export const catalogPlans: Record<CatalogPlanId, CatalogPlan> = {
  care_essential: {
    product: {
      id: "studio_artemis_care_essential",
      name: "Care Essential",
      description: "Managed hosting on our servers, with updates and backups.",
      category: "hosting",
    },
    monthlyAmount: 2900,
  },
  care_pro: {
    product: {
      id: "studio_artemis_care_pro",
      name: "Care Pro",
      description: "Care Essential plus monthly dev hours and reports.",
      // Hosting and optional labor share one price until the owner sets
      // how the $99 divides; both are exempt services.
      category: "hosting",
    },
    monthlyAmount: 9900,
  },
  ai_assistant: {
    product: {
      id: "studio_artemis_ai_assistant",
      name: "AI Assistant",
      description: "A hosted phone or chat assistant trained on your business.",
      category: "saas_ai_assistant",
    },
    monthlyAmount: 9900,
  },
  website_monthly: {
    product: {
      id: "studio_artemis_website_monthly",
      name: "Pay-monthly website",
      description:
        "A business site we design, build and host for you, paid monthly over 12 months.",
      // Delivered as a hosted site: the client never receives its files
      // unless a separate transfer is billed.
      category: "hosting",
    },
    monthlyAmount: 7900,
    termMonths: 12,
  },
};

// Stripe bills a month-end start on the last day of shorter months, so the
// term ends there too instead of spilling into the next month.
const addCalendarMonths = (start: Date, months: number): Date => {
  const end = new Date(start);
  end.setUTCDate(1);
  end.setUTCMonth(end.getUTCMonth() + months);
  const lastDayOfMonth = new Date(
    Date.UTC(end.getUTCFullYear(), end.getUTCMonth() + 1, 0),
  ).getUTCDate();
  end.setUTCDate(Math.min(start.getUTCDate(), lastDayOfMonth));
  return end;
};

// When a fixed-term plan that started billing at `billingStart` must end:
// the moment its next payment after the last one would fall due.
export const fixedTermEndFor = (
  plan: SubscriptionPlan,
  billingStart: Date,
): Date | undefined => {
  if (plan === customPlanId) return undefined;
  const { termMonths } = catalogPlans[plan];
  return termMonths === undefined
    ? undefined
    : addCalendarMonths(billingStart, termMonths);
};

// The monthly price's lookup key is the plan id itself.
const priceForPlan = (plan: CatalogPlanId): CatalogPrice => {
  const { product, monthlyAmount } = catalogPlans[plan];
  return {
    lookupKey: plan,
    product,
    unitAmount: monthlyAmount,
    interval: "month",
  };
};

export const catalogPrices: readonly CatalogPrice[] =
  catalogPlanIds.map(priceForPlan);

export const checkoutLookupKeysFor = (plan: CatalogPlanId): string[] => [
  priceForPlan(plan).lookupKey,
];

// Catalog products keep fixed ids, so a subscription item names its plan
// even after the seed moves the lookup key to a replacement price.
export const planForProductId = (
  productId: string | null,
): CatalogPlanId | undefined =>
  catalogPlanIds.find((plan) => catalogPlans[plan].product.id === productId);

export const planForLookupKey = (
  lookupKey: string | null,
): CatalogPlanId | undefined => toCatalogPlanId(lookupKey);
