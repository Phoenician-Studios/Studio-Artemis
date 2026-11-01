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
import { planOffers } from "@/lib/content/plan-offers";
import { routes } from "@/lib/routes";
import { openCustomerPortal, startPlanCheckout } from "./actions";

export const metadata: Metadata = { title: "Billing" };

const planOptions: PlanOption[] = planOffers.map((offer) => ({
  ...offer,
  checkout: startPlanCheckout.bind(null, offer.id),
}));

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
