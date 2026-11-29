import { formatUsd } from "@/lib/format/currency";
import { catalogPlans } from "@/lib/stripe/catalog";
import type { CatalogPlanId, Subscription } from "@/lib/types/models";
import { catalogPlanIds } from "@/lib/validation/subscription";

export type PlanOffer = {
  id: CatalogPlanId;
  name: string;
  description: string;
  price: string;
};

export const formatMonthlyPrice = (amount: number) => `${formatUsd(amount)}/mo`;

export const monthlyPriceOf = (plan: CatalogPlanId) =>
  formatMonthlyPrice(catalogPlans[plan].monthlyAmount);

// Display copy comes from the same catalog the seed script and Checkout use,
// so the prices shown can't drift from the prices charged.
export const planOffers: readonly PlanOffer[] = catalogPlanIds.map((plan) => {
  const { product } = catalogPlans[plan];
  return {
    id: plan,
    name: product.name,
    description: product.description,
    price: monthlyPriceOf(plan),
  };
});

export const planOfferFor = (plan: CatalogPlanId): PlanOffer => {
  const offer = planOffers.find(({ id }) => id === plan);
  if (!offer) throw new Error(`No offer for plan ${plan}.`);
  return offer;
};

// Custom plans carry the name an admin gave them; a record saved without one
// still needs a label.
const customPlanFallbackName = "Monthly plan";

export const subscriptionNameOf = ({ plan, name }: Subscription): string =>
  plan === "custom"
    ? (name ?? customPlanFallbackName)
    : planOfferFor(plan).name;

// Existing subscribers keep their price when the catalog changes, so show
// what Stripe charges them when it is known.
export const chargedMonthlyPriceOf = ({
  plan,
  monthlyAmount,
}: Subscription): string | undefined => {
  if (monthlyAmount !== undefined) return formatMonthlyPrice(monthlyAmount);
  return plan === "custom" ? undefined : planOfferFor(plan).price;
};
