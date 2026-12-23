import { formatUsd } from "@/lib/format/currency";
import { catalogPlans } from "@/lib/stripe/catalog";
import type { CatalogPlanId, Subscription } from "@/lib/types/models";
import { offeredPlanIds } from "@/lib/validation/subscription";

export type PlanOffer = {
  id: CatalogPlanId;
  name: string;
  description: string;
  // Smallest currency unit (cents).
  monthlyAmount: number;
  price: string;
};

export const formatMonthlyPrice = (amount: number) => `${formatUsd(amount)}/mo`;

export const monthlyPriceOf = (plan: CatalogPlanId) =>
  formatMonthlyPrice(catalogPlans[plan].monthlyAmount);

// Display copy comes from the same catalog the seed script and Checkout use,
// so the prices shown can't drift from the prices charged.
export const planOfferFor = (plan: CatalogPlanId): PlanOffer => {
  const { product, monthlyAmount } = catalogPlans[plan];
  return {
    id: plan,
    name: product.name,
    description: product.description,
    monthlyAmount,
    price: formatMonthlyPrice(monthlyAmount),
  };
};

// What is on sale; a client may still have a retired plan.
export const planOffers: readonly PlanOffer[] =
  offeredPlanIds.map(planOfferFor);

// Custom plans carry the name an admin gave them; a record saved without one
// still needs a label.
const customPlanFallbackName = "Monthly plan";

export const subscriptionNameOf = ({ plan, name }: Subscription): string =>
  plan === "custom"
    ? (name ?? customPlanFallbackName)
    : planOfferFor(plan).name;

// Existing subscribers keep their price when the catalog changes, so show
// what Stripe charges them when it is known.
export const chargedMonthlyAmountOf = ({
  plan,
  monthlyAmount,
}: Subscription): number | undefined => {
  if (monthlyAmount !== undefined) return monthlyAmount;
  return plan === "custom" ? undefined : catalogPlans[plan].monthlyAmount;
};

export const chargedMonthlyPriceOf = (
  plan: Subscription,
): string | undefined => {
  const amount = chargedMonthlyAmountOf(plan);
  return amount === undefined ? undefined : formatMonthlyPrice(amount);
};
