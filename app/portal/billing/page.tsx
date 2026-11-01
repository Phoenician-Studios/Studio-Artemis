import { CreditCardIcon } from "@heroicons/react/24/outline";
import type { Metadata } from "next";
import { BillingActionButton } from "@/components/billing/billing-action-button";
import {
  PlanOptions,
  type PlanOption,
} from "@/components/billing/plan-options";
import { EmptyState } from "@/components/portal/empty-state";
import { PortalPage } from "@/components/portal/portal-page";
import { requireUser } from "@/lib/auth/current-user";
import { formatUsd } from "@/lib/format/currency";
import { routes } from "@/lib/routes";
import { catalogPlans, type CatalogPlan } from "@/lib/stripe/catalog";
import { subscriptionPlans } from "@/lib/validation/subscription";
import { openCustomerPortal, startPlanCheckout } from "./actions";

export const metadata: Metadata = { title: "Billing" };

const planPrice = ({ monthlyAmount, setupFeeAmount }: CatalogPlan) => {
  const monthly = `${formatUsd(monthlyAmount)}/mo`;
  return setupFeeAmount === undefined
    ? monthly
    : `${monthly} + ${formatUsd(setupFeeAmount)} setup`;
};

const planOptions: PlanOption[] = subscriptionPlans.map((plan) => {
  const { product } = catalogPlans[plan];
  return {
    id: plan,
    name: product.name,
    description: product.description,
    price: planPrice(catalogPlans[plan]),
    checkout: startPlanCheckout.bind(null, plan),
  };
});

const PortalBillingPage = async () => {
  await requireUser(routes.portalBilling);

  return (
    <PortalPage title="Billing" description="Payments and your monthly plan.">
      <EmptyState
        icon={CreditCardIcon}
        title="No payments yet"
        description="Deposits, invoices and your plan will be listed here."
        action={
          <BillingActionButton action={openCustomerPortal} variant="outline">
            Manage billing
          </BillingActionButton>
        }
      />
      <PlanOptions plans={planOptions} />
    </PortalPage>
  );
};

export default PortalBillingPage;
