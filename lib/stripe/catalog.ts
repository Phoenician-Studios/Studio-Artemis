import type { CatalogPlanId, SubscriptionPlan } from "@/lib/types/models";
import { monthlyItems } from "@/lib/content/price-list";
import {
  aiAssistantTaxCode,
  hostingTaxCode,
  serviceTaxCode,
} from "@/lib/stripe/tax-codes";
import {
  catalogPlanIds,
  customPlanId,
  offeredPlanIds,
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
  // Wording an earlier seed wrote, replaced on the next run. Anything else in
  // Stripe is the owner's own edit and stays.
  formerName?: string;
  formerDescription?: string;
  // Stripe tax code. Every catalog plan is a service the studio runs;
  // nothing in the catalog transfers software.
  taxCode: string;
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

// Amounts on sale come from the public price list, so the prices shown can't
// drift from the prices charged.
export const catalogPlans: Record<CatalogPlanId, CatalogPlan> = {
  website_hosting: {
    product: {
      id: "studio_artemis_website_hosting",
      name: "Website hosting",
      description:
        "Your website on our servers, with a security certificate, updates and backups.",
      taxCode: hostingTaxCode,
    },
    monthlyAmount: monthlyItems.hosting.priceCents,
  },
  care_pro: {
    product: {
      id: "studio_artemis_care_pro",
      name: "Care Pro",
      description:
        "Content updates, 2 custom features a month and custom reports. Website hosting is included.",
      formerDescription: "Care Essential plus monthly dev hours and reports.",
      // Hosting and labor share one price until the owner sets how it
      // divides; both are exempt services.
      taxCode: hostingTaxCode,
    },
    monthlyAmount: monthlyItems["care-pro"].priceCents,
  },
  ai_assistant: {
    product: {
      id: "studio_artemis_ai_assistant",
      name: "AI phone receptionist",
      formerName: "AI Assistant",
      description:
        "Answers your calls day and night. 200 call minutes a month, then $0.35 a minute.",
      formerDescription:
        "A hosted phone or chat assistant trained on your business.",
      taxCode: aiAssistantTaxCode,
    },
    monthlyAmount: monthlyItems["ai-assistant"].priceCents,
  },
  ads_management: {
    product: {
      id: "studio_artemis_ads_management",
      name: "Google Ads management",
      description:
        "We check searches and refresh your ads. Your ad budget is separate and goes to Google.",
      taxCode: serviceTaxCode,
    },
    monthlyAmount: monthlyItems["ads-management"].priceCents,
  },
  care_essential: {
    product: {
      id: "studio_artemis_care_essential",
      name: "Care Essential",
      description: "Managed hosting on our servers, with updates and backups.",
      taxCode: hostingTaxCode,
    },
    monthlyAmount: 2900,
  },
  website_monthly: {
    product: {
      id: "studio_artemis_website_monthly",
      name: "Pay-monthly website",
      description:
        "A business site we design, build and host for you, paid monthly over 12 months.",
      // Delivered as a hosted site: the client never receives its files
      // unless a separate transfer is billed.
      taxCode: hostingTaxCode,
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

// Only what is on sale: a retired plan keeps the price its clients pay.
export const catalogPrices: readonly CatalogPrice[] =
  offeredPlanIds.map(priceForPlan);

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
