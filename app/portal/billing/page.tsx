import { payFor } from "@/app/portal/payments/pay-for";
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
import {
  InvoiceList,
  InvoicesUnavailable,
} from "@/components/portal/invoice-list";
import { PaymentHistory } from "@/components/portal/payment-history";
import { DuePaymentRequests } from "@/components/portal/payment-request-banner";
import { PortalPage } from "@/components/portal/portal-page";
import { PortalSection } from "@/components/portal/portal-section";
import { requireUser } from "@/lib/auth/current-user";
import { planOffers } from "@/lib/content/plan-offers";
import { routes } from "@/lib/routes";
import { privatePageMetadata } from "@/lib/seo/page-metadata";
import {
  getBillingService,
  isBillingTestMode,
} from "@/lib/services/billing-service";
import { getClientPortalService } from "@/lib/services/client-portal-service";
import type { InvoiceHistory } from "@/lib/types/models";
import { parseCheckoutOutcome } from "@/lib/validation/checkout-outcome";
import {
  openCustomerPortal,
  openPaymentMethodUpdate,
  startPlanCheckout,
} from "./actions";

export const metadata = privatePageMetadata("Billing");

const planOptions: PlanOption[] = planOffers.map((offer) => ({
  ...offer,
  checkout: startPlanCheckout.bind(null, offer.id),
}));

// Invoices are read live from Stripe; when it can't be reached the rest of
// the page, which comes from Firestore, still loads.
type InvoiceListing =
  ({ status: "listed" } & InvoiceHistory) | { status: "unavailable" };

const loadInvoices = async (uid: string): Promise<InvoiceListing> => {
  try {
    return {
      status: "listed",
      ...(await getBillingService().listInvoices(uid)),
    };
  } catch (error) {
    console.error("Listing invoices failed", error);
    return { status: "unavailable" };
  }
};

const BillingActions = () => (
  <div className="flex flex-col gap-3">
    <BillingActionButton action={openPaymentMethodUpdate}>
      Update payment method
    </BillingActionButton>
    <BillingActionButton action={openCustomerPortal} variant="outline">
      Manage billing
    </BillingActionButton>
  </div>
);

const PortalBillingPage = async ({
  searchParams,
}: PageProps<"/portal/billing">) => {
  const user = await requireUser(routes.portalBilling);
  const portal = getClientPortalService();
  const [
    payments,
    activePlans,
    duePaymentRequests,
    invoiceListing,
    { checkout },
  ] = await Promise.all([
    portal.listPayments(user.uid),
    portal.listActivePlans(user.uid),
    portal.listDuePaymentRequests(user.uid),
    loadInvoices(user.uid),
    searchParams,
  ]);
  const checkoutOutcome = parseCheckoutOutcome(checkout);

  return (
    <PortalPage
      title="Billing"
      description="Payments, invoices and your monthly plan."
    >
      {isBillingTestMode() && <TestModeBanner />}
      {checkoutOutcome && <CheckoutNotice outcome={checkoutOutcome} />}
      <DuePaymentRequests requests={duePaymentRequests} payFor={payFor} />
      <div className="grid gap-8 lg:grid-cols-3">
        <PortalSection
          title="Payment history"
          link={{ label: "All payments", href: routes.portalPayments }}
          className="lg:col-span-2"
        >
          <PaymentHistory payments={payments} />
        </PortalSection>
        <PortalSection title="Your plans">
          <ActivePlansCard plans={activePlans} action={<BillingActions />} />
        </PortalSection>
      </div>
      <PortalSection title="Invoices">
        {invoiceListing.status === "listed" ? (
          <InvoiceList
            invoices={invoiceListing.invoices}
            hasOlderInvoices={invoiceListing.hasOlderInvoices}
          />
        ) : (
          <InvoicesUnavailable />
        )}
      </PortalSection>
      <PlanOptions
        plans={planOptions}
        subscribedPlanIds={activePlans.map(({ plan }) => plan)}
      />
    </PortalPage>
  );
};

export default PortalBillingPage;
