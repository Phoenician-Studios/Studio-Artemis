import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { changeRequestStatus, createPaymentLink } from "@/app/admin/actions";
import { AdminPage } from "@/components/admin/admin-page";
import { AdminSection } from "@/components/admin/admin-section";
import { PaymentLinkDialog } from "@/components/admin/payment-link-dialog";
import { RequestPayments } from "@/components/admin/request-payments";
import { RequestStatusSelect } from "@/components/admin/request-status-select";
import { RequestSummary } from "@/components/admin/request-summary";
import { requireAdmin } from "@/lib/auth/current-user";
import { adminRequestHref, routes } from "@/lib/routes";
import {
  getAdminRequestService,
  type RequestDetail,
} from "@/lib/services/admin-request-service";
import { ProjectRequestNotFoundError } from "@/lib/services/project-request-errors";
import { requestIdSchema } from "@/lib/validation/admin";

export const metadata: Metadata = {
  title: "Project request",
  robots: { index: false, follow: false },
};

const findRequestDetail = async (id: string): Promise<RequestDetail> => {
  const requestId = requestIdSchema.safeParse(id);
  if (!requestId.success) notFound();

  try {
    return await getAdminRequestService().getRequestDetail(requestId.data);
  } catch (error) {
    if (error instanceof ProjectRequestNotFoundError) notFound();
    throw error;
  }
};

const AdminRequestPage = async ({
  params,
}: PageProps<"/admin/requests/[id]">) => {
  const { id } = await params;
  await requireAdmin(adminRequestHref(id));
  const { request, payments } = await findRequestDetail(id);

  return (
    <AdminPage
      title={request.name}
      description={request.company}
      backLink={{ href: routes.admin, label: "All requests" }}
      actions={
        <RequestStatusSelect
          status={request.status}
          onChange={changeRequestStatus.bind(null, request.id)}
        />
      }
    >
      <AdminSection title="Request">
        <RequestSummary request={request} />
      </AdminSection>
      <AdminSection
        title="Payments"
        actions={
          <PaymentLinkDialog
            clientName={request.name}
            onCreate={createPaymentLink.bind(null, request.id)}
          />
        }
      >
        <RequestPayments payments={payments} />
      </AdminSection>
    </AdminPage>
  );
};

export default AdminRequestPage;
