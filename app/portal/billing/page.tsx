import { BillingActionButton } from "@/components/billing/billing-action-button";
import {
  PlanOptions,
  type PlanOption,
} from "@/components/billing/plan-options";
import {
  CheckoutNotice,
  TestModeBanner,
} from "@/components/portal/billing-notices";
import { ActivePlansCard } from "@/components/portal/active-plans-card";
import { PaymentHistory } from "@/components/portal/payment-history";
import { PortalPage } from "@/components/portal/portal-page";
import { PortalSection } from "@/components/portal/portal-section";
import { requireUser } from "@/lib/auth/current-user";
import { planOffers } from "@/lib/content/plan-offers";
import { routes } from "@/lib/routes";
import { privatePageMetadata } from "@/lib/seo/page-metadata";
import { isBillingTestMode } from "@/lib/services/billing-service";
import { getClientPortalService } from "@/lib/services/client-portal-service";
import { parseCheckoutOutcome } from "@/lib/validation/checkout-outcome";
import { openCustomerPortal, startPlanCheckout } from "./actions";

export const metadata = privatePageMetadata("Billing");

const planOptions: PlanOption[] = planOffers.map((offer) => ({
  ...offer,
  checkout: startPlanCheckout.bind(null, offer.id),
}));

const PortalBillingPage = async ({
  searchParams,
}: PageProps<"/portal/billing">) => {
  const user = await requireUser(routes.portalBilling);
  const portal = getClientPortalService();
  const [payments, activePlans, { checkout }] = await Promise.all([
    portal.listPayments(user.uid),
    portal.listActivePlans(user.uid),
    searchParams,
  ]);
  const checkoutOutcome = parseCheckoutOutcome(checkout);

  return (
    <PortalPage title="Billing" description="Payments and your monthly plan.">
      {isBillingTestMode() && <TestModeBanner />}
      {checkoutOutcome && <CheckoutNotice outcome={checkoutOutcome} />}
      <div className="grid gap-8 lg:grid-cols-3">
        <PortalSection title="Payment history" className="lg:col-span-2">
          <PaymentHistory payments={payments} />
        </PortalSection>
        <PortalSection title="Your plans">
          <ActivePlansCard
            plans={activePlans}
            action={
              <BillingActionButton
                action={openCustomerPortal}
                variant="outline"
              >
                Manage billing
              </BillingActionButton>
            }
          />
        </PortalSection>
      </div>
      <PlanOptions
        plans={planOptions}
        subscribedPlanIds={activePlans.map(({ plan }) => plan)}
      />
    </PortalPage>
  );
};

export default PortalBillingPage;
