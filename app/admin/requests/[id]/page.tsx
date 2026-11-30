import { notFound } from "next/navigation";
import {
  cancelPaymentRequest,
  changeMonthlyPlanAmount,
  changeRequestStatus,
  createMonthlyPlanLink,
  createPaymentLink,
  createProjectPaymentRequest,
} from "@/app/admin/actions";
import { AdminPage } from "@/components/admin/admin-page";
import { AdminSection } from "@/components/admin/admin-section";
import { MonthlyPlanDialog } from "@/components/admin/monthly-plan-dialog";
import { PaymentLinkDialog } from "@/components/admin/payment-link-dialog";
import { PaymentRequestDialog } from "@/components/admin/payment-request-dialog";
import { PaymentRequestsTable } from "@/components/admin/payment-requests-table";
import { RequestPayments } from "@/components/admin/request-payments";
import { PlansTable } from "@/components/admin/plans-table";
import { RequestStatusSelect } from "@/components/admin/request-status-select";
import { RequestSummary } from "@/components/admin/request-summary";
import { requireAdmin } from "@/lib/auth/current-user";
import { adminRequestHref, routes } from "@/lib/routes";
import { privatePageMetadata } from "@/lib/seo/page-metadata";
import {
  getAdminRequestService,
  type RequestDetail,
} from "@/lib/services/admin-request-service";
import { ProjectRequestNotFoundError } from "@/lib/services/project-request-errors";
import { requestIdSchema } from "@/lib/validation/admin";

export const metadata = privatePageMetadata("Project request");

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
  const { request, payments, paymentRequests, plans } =
    await findRequestDetail(id);
  // Payment requests are paid from the portal, so only a client with an
  // account can get one.
  const hasAccount = request.uid !== null;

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
      {hasAccount && (
        <AdminSection
          title="Payment requests"
          actions={
            <PaymentRequestDialog
              clientName={request.name}
              onCreate={createProjectPaymentRequest.bind(null, request.id)}
            />
          }
        >
          <PaymentRequestsTable
            requests={paymentRequests}
            cancelFor={(paymentRequestId) =>
              cancelPaymentRequest.bind(null, paymentRequestId)
            }
            emptyMessage="No payment requests yet. List the services you provided and the client pays from their portal."
          />
        </AdminSection>
      )}
      <AdminSection
        title="Payments"
        actions={
          <PaymentLinkDialog
            clientName={request.name}
            onCreate={createPaymentLink.bind(null, request.id)}
            isSecondary={hasAccount}
          />
        }
      >
        <RequestPayments payments={payments} />
      </AdminSection>
      <AdminSection
        title="Monthly plans"
        actions={
          <MonthlyPlanDialog
            clientName={request.name}
            onCreate={createMonthlyPlanLink.bind(null, request.id)}
          />
        }
      >
        <PlansTable
          plans={plans}
          emptyMessage="No monthly plan yet. Plans appear here once the client completes Checkout."
          changeAmountFor={(planId) =>
            changeMonthlyPlanAmount.bind(null, planId)
          }
        />
      </AdminSection>
    </AdminPage>
  );
};

export default AdminRequestPage;
