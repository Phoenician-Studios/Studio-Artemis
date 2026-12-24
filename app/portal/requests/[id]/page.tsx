import { notFound } from "next/navigation";
import { loadClient } from "@/app/portal/load-client";
import { signAgreement } from "@/app/portal/requests/[id]/actions";
import { PaidTotal } from "@/components/billing/paid-total";
import { BackLink } from "@/components/layout/back-link";
import { AgreementSection } from "@/components/portal/agreement-section";
import { PaymentEntryList } from "@/components/portal/payment-entry-list";
import { PortalPage } from "@/components/portal/portal-page";
import { PortalSection } from "@/components/portal/portal-section";
import { RequestDetails } from "@/components/portal/request-details";
import { firstPaymentRequestId } from "@/lib/agreements/first-payment";
import { isSigningOpen } from "@/lib/agreements/is-signing-open";
import { projectTitle } from "@/lib/content/project-request-options";
import { portalRequestHref, routes } from "@/lib/routes";
import { privatePageMetadata } from "@/lib/seo/page-metadata";
import { getAgreementService } from "@/lib/services/agreement-service";
import {
  getClientPortalService,
  type PortalProject,
} from "@/lib/services/client-portal-service";
import { isPaymentRequestDue } from "@/lib/validation/payment-request";

export const metadata = privatePageMetadata("Project request");

const dueFirstPayment = ({ request, paymentEntries }: PortalProject) =>
  paymentEntries
    .flatMap((entry) => (entry.kind === "request" ? [entry.request] : []))
    .find(
      ({ id, status }) =>
        id === firstPaymentRequestId(request.id) && isPaymentRequestDue(status),
    );

// A signed agreement always shows; an unsigned one only while clients can
// sign online.
const loadAgreement = async (project: PortalProject) => {
  const { id, agreement } = project.request;
  if (!agreement) return undefined;
  if (!agreement.signature && !(await isSigningOpen())) return undefined;

  return {
    requestId: id,
    view: getAgreementService().viewAgreement(project.request, agreement),
    signature: agreement.signature,
    firstPayment: dueFirstPayment(project),
  };
};

const PortalRequestPage = async ({
  params,
}: PageProps<"/portal/requests/[id]">) => {
  const { id } = await params;
  const user = await loadClient(portalRequestHref(id));
  // Someone else's project is a 404 too, so ids reveal nothing.
  const project = await getClientPortalService().findProject(user.uid, id);
  if (!project) notFound();
  const { request, payments, paymentEntries } = project;
  const agreement = await loadAgreement(project);

  return (
    <PortalPage
      title={projectTitle(request)}
      description={[request.company, `Sent by ${request.name}.`]
        .filter(Boolean)
        .join(". ")}
    >
      <BackLink href={routes.portalRequests} label="All requests" />
      {agreement && (
        <AgreementSection
          {...agreement}
          onSign={signAgreement.bind(null, request.id)}
        />
      )}
      <RequestDetails request={request} />
      <PortalSection title="Payments">
        <PaidTotal payments={payments} />
        <PaymentEntryList entries={paymentEntries} />
      </PortalSection>
    </PortalPage>
  );
};

export default PortalRequestPage;
