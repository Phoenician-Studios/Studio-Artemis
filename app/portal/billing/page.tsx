import { autoPayFor } from "@/app/portal/billing/auto-pay-for";
import {
  isPlanAwaitingWebhook,
  isReturnedPlanMissing,
  loadReturnedCheckout,
} from "@/app/portal/billing/load-returned-checkout";
import { startFor } from "@/app/portal/billing/start-for";
import { payFor } from "@/app/portal/payments/pay-for";
import { BillingActionButton } from "@/components/billing/billing-action-button";
import { RefreshWhileSettling } from "@/components/billing/refresh-while-settling";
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
import { DueSubscriptionRequests } from "@/components/portal/subscription-request-banner";
import { requireUser } from "@/lib/auth/current-user";
import { routes } from "@/lib/routes";
import { privatePageMetadata } from "@/lib/seo/page-metadata";
import {
  getBillingService,
  isBillingTestMode,
} from "@/lib/services/billing-service";
import { getClientPortalService } from "@/lib/services/client-portal-service";
import type { InvoiceHistory } from "@/lib/types/models";
import { parseCheckoutOutcome } from "@/lib/validation/checkout-outcome";
import { openCustomerPortal, openPaymentMethodUpdate } from "./actions";

export const metadata = privatePageMetadata("Billing");

// The catalog plans (Website hosting, Care Pro and so on) are hidden from
// clients for now; the studio sets up each client's plan from the admin.
// PlanOptions and the startPlanCheckout action are kept for when they return.

const manageServicesLink = {
  label: "Change or cancel",
  href: routes.portalServices,
};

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

// Read live from Stripe like the invoices. If Stripe can't be reached the
// button still works, so it falls back to the wording for a saved card.
const loadHasPaymentMethod = async (uid: string): Promise<boolean> => {
  try {
    return await getBillingService().hasPaymentMethod(uid);
  } catch (error) {
    console.error("Checking for a saved payment method failed", error);
    return true;
  }
};

const BillingActions = ({
  hasPaymentMethod,
}: {
  hasPaymentMethod: boolean;
}) => (
  <div className="flex flex-col gap-3">
    <BillingActionButton action={openPaymentMethodUpdate}>
      {hasPaymentMethod ? "Update payment method" : "Add payment method"}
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
    recordedPlans,
    duePaymentRequests,
    dueSubscriptionRequests,
    invoiceListing,
    hasPaymentMethod,
    query,
  ] = await Promise.all([
    portal.listPayments(user.uid),
    portal.listActivePlans(user.uid),
    portal.listRecordedPlans(user.uid),
    portal.listDuePaymentRequests(user.uid),
    portal.listDueSubscriptionRequests(user.uid),
    loadInvoices(user.uid),
    loadHasPaymentMethod(user.uid),
    searchParams,
  ]);
  const checkoutOutcome = parseCheckoutOutcome(query.checkout);
  // The plan just started stays open until its webhook lands; its banner is
  // hidden meanwhile and the page refreshes until the plan shows.
  const returned = await loadReturnedCheckout(user.uid, query);
  const shownSubscriptionRequests = dueSubscriptionRequests.filter(
    (request) => !isPlanAwaitingWebhook(request, returned),
  );
  const hasPlanAwaitingWebhook =
    shownSubscriptionRequests.length < dueSubscriptionRequests.length ||
    isReturnedPlanMissing(returned, activePlans);

  return (
    <PortalPage
      title="Billing"
      description="Payments, invoices and your monthly plan."
    >
      {isBillingTestMode() && <TestModeBanner />}
      {checkoutOutcome && <CheckoutNotice outcome={checkoutOutcome} />}
      {hasPlanAwaitingWebhook && <RefreshWhileSettling />}
      <DueSubscriptionRequests
        requests={shownSubscriptionRequests}
        startFor={startFor}
      />
      <DuePaymentRequests requests={duePaymentRequests} payFor={payFor} />
      <div className="grid gap-8 lg:grid-cols-3">
        <PortalSection
          title="Payment history"
          link={{ label: "All payments", href: routes.portalPayments }}
          className="lg:col-span-2"
        >
          <PaymentHistory payments={payments} />
        </PortalSection>
        <PortalSection title="Your plans" link={manageServicesLink}>
          <ActivePlansCard
            plans={activePlans}
            recordedPlans={recordedPlans}
            autoPayFor={autoPayFor}
            action={<BillingActions hasPaymentMethod={hasPaymentMethod} />}
          />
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
    </PortalPage>
  );
};

export default PortalBillingPage;
