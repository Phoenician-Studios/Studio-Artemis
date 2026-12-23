import { notFound } from "next/navigation";
import { PaidTotal } from "@/components/billing/paid-total";
import { BackLink } from "@/components/layout/back-link";
import { PaymentEntryList } from "@/components/portal/payment-entry-list";
import { PortalPage } from "@/components/portal/portal-page";
import { PortalSection } from "@/components/portal/portal-section";
import { RequestDetails } from "@/components/portal/request-details";
import { requireUser } from "@/lib/auth/current-user";
import { projectTitle } from "@/lib/content/project-request-options";
import { portalRequestHref, routes } from "@/lib/routes";
import { privatePageMetadata } from "@/lib/seo/page-metadata";
import { getClientPortalService } from "@/lib/services/client-portal-service";

export const metadata = privatePageMetadata("Project request");

const PortalRequestPage = async ({
  params,
}: PageProps<"/portal/requests/[id]">) => {
  const { id } = await params;
  const user = await requireUser(portalRequestHref(id));
  // Someone else's project is a 404 too, so ids reveal nothing.
  const project = await getClientPortalService().findProject(user.uid, id);
  if (!project) notFound();
  const { request, payments, paymentEntries } = project;

  return (
    <PortalPage
      title={projectTitle(request)}
      description={[request.company, `Sent by ${request.name}.`]
        .filter(Boolean)
        .join(". ")}
    >
      <BackLink href={routes.portalRequests} label="All requests" />
      <RequestDetails request={request} />
      <PortalSection title="Payments">
        <PaidTotal payments={payments} />
        <PaymentEntryList entries={paymentEntries} />
      </PortalSection>
    </PortalPage>
  );
};

export default PortalRequestPage;
