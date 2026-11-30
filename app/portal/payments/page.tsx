import { DuePaymentRequests } from "@/components/portal/payment-request-banner";
import { PaymentEntryList } from "@/components/portal/payment-entry-list";
import { PortalPage } from "@/components/portal/portal-page";
import { PortalSection } from "@/components/portal/portal-section";
import { requireUser } from "@/lib/auth/current-user";
import { routes } from "@/lib/routes";
import { privatePageMetadata } from "@/lib/seo/page-metadata";
import { getClientPortalService } from "@/lib/services/client-portal-service";
import { payFor } from "./pay-for";

export const metadata = privatePageMetadata("Payments");

const PortalPaymentsPage = async () => {
  const user = await requireUser(routes.portalPayments);
  const portal = getClientPortalService();
  const [due, entries] = await Promise.all([
    portal.listDuePaymentRequests(user.uid),
    portal.listPaymentEntries(user.uid),
  ]);

  return (
    <PortalPage
      title="Payments"
      description="Payment requests from the studio and everything you've paid."
    >
      <DuePaymentRequests requests={due} payFor={payFor} />
      <PortalSection title="All payments">
        <PaymentEntryList entries={entries} />
      </PortalSection>
    </PortalPage>
  );
};

export default PortalPaymentsPage;
