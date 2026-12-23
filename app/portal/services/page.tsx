import Link from "next/link";
import { MonthlyServices } from "@/components/portal/monthly-services";
import { PortalPage } from "@/components/portal/portal-page";
import { RecordedServices } from "@/components/portal/recorded-services";
import { EmptyState } from "@/components/portal/empty-state";
import { requireUser } from "@/lib/auth/current-user";
import { serviceIcons } from "@/lib/content/service-icons";
import { routes } from "@/lib/routes";
import { privatePageMetadata } from "@/lib/seo/page-metadata";
import { getClientPortalService } from "@/lib/services/client-portal-service";
import { cancelService, undoCancellation } from "./actions";

export const metadata = privatePageMetadata("Monthly services");

const PortalServicesPage = async () => {
  const user = await requireUser(routes.portalServices);
  const portal = getClientPortalService();
  const [plans, recordedPlans] = await Promise.all([
    portal.listActivePlans(user.uid),
    portal.listRecordedPlans(user.uid),
  ]);
  const hasServices = plans.length + recordedPlans.length > 0;

  return (
    <PortalPage
      title="Monthly services"
      description="What you pay for each month. Cancel any of them here, and it keeps working until the end of the month you have paid for."
    >
      {plans.length > 0 && (
        <MonthlyServices
          plans={plans}
          cancelService={cancelService}
          undoCancellation={undoCancellation}
        />
      )}
      <RecordedServices plans={recordedPlans} />
      {!hasServices && (
        <EmptyState
          icon={serviceIcons.custom}
          title="No monthly services"
          description="When the studio sets one up for you, it shows here."
        />
      )}
      <p className="text-muted-foreground">
        Your card and invoices are on the{" "}
        <Link
          href={routes.portalBilling}
          className="text-primary underline underline-offset-4 hover:text-primary-hover"
        >
          Billing
        </Link>{" "}
        page.
      </p>
    </PortalPage>
  );
};

export default PortalServicesPage;
