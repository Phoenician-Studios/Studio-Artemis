import Link from "next/link";
import { startFor } from "@/app/portal/billing/start-for";
import { payFor } from "@/app/portal/payments/pay-for";
import { ActivePlansCard } from "@/components/portal/active-plans-card";
import { PaymentHistory } from "@/components/portal/payment-history";
import { DuePaymentRequests } from "@/components/portal/payment-request-banner";
import { PortalPage } from "@/components/portal/portal-page";
import { PortalSection } from "@/components/portal/portal-section";
import { RequestList } from "@/components/portal/request-list";
import { DueSubscriptionRequests } from "@/components/portal/subscription-request-banner";
import { Button } from "@/components/ui/button";
import { requireUser } from "@/lib/auth/current-user";
import { routes } from "@/lib/routes";
import { privatePageMetadata } from "@/lib/seo/page-metadata";
import { getClientPortalService } from "@/lib/services/client-portal-service";

export const metadata = privatePageMetadata("Portal");

const PortalOverviewPage = async () => {
  const user = await requireUser(routes.portal);
  const {
    recentRequests,
    recentPayments,
    activePlans,
    recordedPlans,
    duePaymentRequests,
    dueSubscriptionRequests,
  } = await getClientPortalService().getOverview(user.uid);
  const greeting = user.name ? `Welcome, ${user.name}` : "Welcome";

  return (
    <PortalPage
      title={greeting}
      description="Your project requests, payments and plan, all in one place."
    >
      <DuePaymentRequests requests={duePaymentRequests} payFor={payFor} />
      <DueSubscriptionRequests
        requests={dueSubscriptionRequests}
        startFor={startFor}
      />
      <div className="grid gap-8 lg:grid-cols-3">
        <PortalSection
          title="Recent requests"
          link={{ label: "All requests", href: routes.portalRequests }}
          className="lg:col-span-2"
        >
          <RequestList requests={recentRequests} />
        </PortalSection>
        <PortalSection title="Your plans">
          <ActivePlansCard
            plans={activePlans}
            recordedPlans={recordedPlans}
            action={
              <Button asChild variant="outline">
                <Link href={routes.portalServices}>Manage services</Link>
              </Button>
            }
          />
        </PortalSection>
      </div>
      <PortalSection
        title="Recent payments"
        link={{ label: "All payments", href: routes.portalPayments }}
      >
        <PaymentHistory payments={recentPayments} />
      </PortalSection>
    </PortalPage>
  );
};

export default PortalOverviewPage;
