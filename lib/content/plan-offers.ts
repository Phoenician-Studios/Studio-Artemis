import { formatUsd } from "@/lib/format/currency";
import { catalogPlans, type CatalogPlan } from "@/lib/stripe/catalog";
import type { SubscriptionPlan } from "@/lib/types/models";
import { subscriptionPlans } from "@/lib/validation/subscription";

export type PlanOffer = {
  id: SubscriptionPlan;
  name: string;
  description: string;
  price: string;
};

const planPrice = ({ monthlyAmount, setupFeeAmount }: CatalogPlan) => {
  const monthly = `${formatUsd(monthlyAmount)}/mo`;
  return setupFeeAmount === undefined
    ? monthly
    : `${monthly} + ${formatUsd(setupFeeAmount)} setup`;
};

// Display copy comes from the same catalog the seed script and Checkout use,
// so the prices shown can't drift from the prices charged.
export const planOffers: readonly PlanOffer[] = subscriptionPlans.map(
  (plan) => {
    const { product } = catalogPlans[plan];
    return {
      id: plan,
      name: product.name,
      description: product.description,
      price: planPrice(catalogPlans[plan]),
    };
  },
);

export const planOfferFor = (plan: SubscriptionPlan): PlanOffer => {
  const offer = planOffers.find(({ id }) => id === plan);
  if (!offer) throw new Error(`No offer for plan ${plan}.`);
  return offer;
};
