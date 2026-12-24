import { notFound } from "next/navigation";
import {
  cancelPaymentRequest,
  cancelSubscriptionRequest,
  changeMonthlyPlanAmount,
  changeRequestStatus,
  createMonthlyPlanLink,
  createPaymentLink,
  createProjectPaymentRequest,
  createProjectSubscriptionRequest,
  updatePaymentRequest,
  updateSubscriptionRequest,
} from "@/app/admin/actions";
import {
  confirmAgreementPrices,
  linkRequestToAccount,
} from "@/app/admin/agreement-actions";
import {
  deleteManualPayment,
  recordManualPayment,
  updateManualPayment,
} from "@/app/admin/manual-payment-actions";
import {
  changeDeliveryStatus,
  deleteProject,
  updateProject,
} from "@/app/admin/project-actions";
import { AdminPage } from "@/components/admin/admin-page";
import { AdminSection } from "@/components/admin/admin-section";
import { AgreementPanel } from "@/components/admin/agreement-panel";
import { DeliveryStatusSelect } from "@/components/admin/delivery-status-select";
import { LinkAccountDialog } from "@/components/admin/link-account-dialog";
import { ManualPaymentDialog } from "@/components/admin/manual-payment-dialog";
import { MonthlyPlanDialog } from "@/components/admin/monthly-plan-dialog";
import { PaidTotal } from "@/components/billing/paid-total";
import { PaymentLinkDialog } from "@/components/admin/payment-link-dialog";
import { PaymentRequestDialog } from "@/components/admin/payment-request-dialog";
import { PaymentRequestsTable } from "@/components/admin/payment-requests-table";
import { PlanRequestDialog } from "@/components/admin/plan-request-dialog";
import { RequestPayments } from "@/components/admin/request-payments";
import { PlansTable } from "@/components/admin/plans-table";
import { ProjectControls } from "@/components/admin/project-controls";
import { RequestStatusSelect } from "@/components/admin/request-status-select";
import { RequestSummary } from "@/components/admin/request-summary";
import { SubscriptionRequestsTable } from "@/components/admin/subscription-requests-table";
import { isSigningOpen } from "@/lib/agreements/is-signing-open";
import { requireAdmin } from "@/lib/auth/current-user";
import { projectTitle } from "@/lib/content/project-request-options";
import { deliveryStatusOf } from "@/lib/project-requests/delivery";
import { adminRequestHref, routes } from "@/lib/routes";
import { isProjectDeletable } from "@/lib/project-requests/deletion";
import { privatePageMetadata } from "@/lib/seo/page-metadata";
import { getAgreementService } from "@/lib/services/agreement-service";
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
  const detail = await findRequestDetail(id);
  const {
    request,
    payments,
    paymentRequests,
    subscriptionRequests,
    plans,
    clientProjects,
  } = detail;
  // Payment and plan requests are paid from the portal, so only a client
  // with an account can get one; a guest gets Checkout links instead.
  const hasAccount = request.uid !== null;
  const deliveryStatus = deliveryStatusOf(request);

  return (
    <AdminPage
      title={projectTitle(request)}
      description={[request.name, request.company].filter(Boolean).join(", ")}
      backLink={{ href: routes.admin, label: "All requests" }}
      actions={
        <div className="flex flex-wrap gap-4">
          <RequestStatusSelect
            status={request.status}
            onChange={changeRequestStatus.bind(null, request.id)}
          />
          {deliveryStatus && (
            <DeliveryStatusSelect
              status={deliveryStatus}
              onChange={changeDeliveryStatus.bind(null, request.id)}
            />
          )}
        </div>
      }
    >
      <AdminSection
        title="Request"
        actions={
          <div className="flex flex-wrap items-start gap-3">
            {!hasAccount && (
              <LinkAccountDialog
                clientName={request.name}
                onLink={linkRequestToAccount.bind(null, request.id)}
              />
            )}
            <ProjectControls
              project={request}
              isDeletable={isProjectDeletable(detail)}
              onSave={updateProject.bind(null, request.id)}
              onDelete={deleteProject.bind(null, request.id)}
            />
          </div>
        }
      >
        <RequestSummary request={request} />
      </AdminSection>
      {request.agreement && (
        <AgreementPanel
          request={request}
          agreement={request.agreement}
          view={getAgreementService().viewAgreement(request, request.agreement)}
          isSigningOpen={await isSigningOpen()}
          onConfirmPrices={confirmAgreementPrices.bind(null, request.id)}
        />
      )}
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
            editing={{
              projects: clientProjects,
              saveFor: (paymentRequestId) =>
                updatePaymentRequest.bind(null, paymentRequestId),
            }}
            emptyMessage="No payment requests yet. List the services you provided and the client pays from their portal."
          />
        </AdminSection>
      )}
      <AdminSection
        title="Payments"
        actions={
          <div className="flex flex-wrap gap-3">
            <ManualPaymentDialog
              variant="add"
              onSave={recordManualPayment.bind(null, request.id)}
            />
            <PaymentLinkDialog
              clientName={request.name}
              onCreate={createPaymentLink.bind(null, request.id)}
              isSecondary={hasAccount}
            />
          </div>
        }
      >
        <PaidTotal payments={payments} />
        <RequestPayments
          payments={payments}
          manualPaymentActions={{
            editFor: (paymentId) =>
              updateManualPayment.bind(null, request.id, paymentId),
            deleteFor: (paymentId) =>
              deleteManualPayment.bind(null, request.id, paymentId),
          }}
        />
      </AdminSection>
      {hasAccount && (
        <AdminSection
          title="Plan requests"
          actions={
            <PlanRequestDialog
              clientName={request.name}
              onCreate={createProjectSubscriptionRequest.bind(null, request.id)}
            />
          }
        >
          <SubscriptionRequestsTable
            requests={subscriptionRequests}
            cancelFor={(subscriptionRequestId) =>
              cancelSubscriptionRequest.bind(null, subscriptionRequestId)
            }
            editing={{
              projects: clientProjects,
              saveFor: (subscriptionRequestId) =>
                updateSubscriptionRequest.bind(null, subscriptionRequestId),
            }}
            emptyMessage="No plan requests yet. Set up a monthly plan and the client starts it from their portal."
          />
        </AdminSection>
      )}
      <AdminSection
        title="Monthly plans"
        actions={
          !hasAccount && (
            <MonthlyPlanDialog
              clientName={request.name}
              onCreate={createMonthlyPlanLink.bind(null, request.id)}
            />
          )
        }
      >
        <PlansTable
          plans={plans}
          emptyMessage={
            hasAccount
              ? "No monthly plan yet. A plan appears here once the client starts it."
              : "No monthly plan yet. Plans appear here once the client completes Checkout."
          }
          changeAmountFor={(planId) =>
            changeMonthlyPlanAmount.bind(null, planId)
          }
        />
      </AdminSection>
    </AdminPage>
  );
};

export default AdminRequestPage;
