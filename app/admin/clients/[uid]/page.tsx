import { notFound } from "next/navigation";
import {
  cancelPaymentRequest,
  cancelSubscriptionRequest,
  changeMonthlyPlanAmount,
  createClientPaymentRequest,
  createClientSubscriptionRequest,
  updatePaymentRequest,
  updateSubscriptionRequest,
} from "@/app/admin/actions";
import {
  addWorkItemForClient,
  importClientWorkItems,
  previewClientWorkItemImport,
} from "@/app/admin/work-item-actions";
import { workItemActions } from "@/app/admin/work-item-row-actions";
import { addProjectForClient } from "@/app/admin/project-actions";
import { AddClientWorkItemDialog } from "@/components/admin/add-client-work-item-dialog";
import { AddProjectDialog } from "@/components/admin/add-project-dialog";
import { AdminEmptyMessage } from "@/components/admin/admin-empty-message";
import { AdminPage } from "@/components/admin/admin-page";
import { AdminSection } from "@/components/admin/admin-section";
import { BillableWorkItems } from "@/components/admin/billable-work-items";
import { ClientSummary } from "@/components/admin/client-summary";
import { CollapsibleAdminSection } from "@/components/admin/collapsible-admin-section";
import { PaymentRequestDialog } from "@/components/admin/payment-request-dialog";
import { PaymentRequestsTable } from "@/components/admin/payment-requests-table";
import { PlanRequestDialog } from "@/components/admin/plan-request-dialog";
import { PlansTable } from "@/components/admin/plans-table";
import { RequestPayments } from "@/components/admin/request-payments";
import { RequestsTable } from "@/components/admin/requests-table";
import { SubscriptionRequestsTable } from "@/components/admin/subscription-requests-table";
import { DownloadWorkItemsLink } from "@/components/work-items/download-work-items-link";
import { ImportWorkItemsDialog } from "@/components/work-items/import-work-items-dialog";
import { requireAdmin } from "@/lib/auth/current-user";
import {
  adminClientHref,
  adminClientWorkItemsCsvHref,
  routes,
} from "@/lib/routes";
import { privatePageMetadata } from "@/lib/seo/page-metadata";
import {
  ClientNotFoundError,
  getAdminClientService,
  type ClientDetail,
} from "@/lib/services/admin-client-service";
import { clientIdSchema } from "@/lib/validation/admin";
import { workItemBillingStates } from "@/lib/work-items/billing-state";

export const metadata = privatePageMetadata("Client");

const findClientDetail = async (uid: string): Promise<ClientDetail> => {
  const clientId = clientIdSchema.safeParse(uid);
  if (!clientId.success) notFound();

  try {
    return await getAdminClientService().getClientDetail(clientId.data);
  } catch (error) {
    if (error instanceof ClientNotFoundError) notFound();
    throw error;
  }
};

const AdminClientPage = async ({
  params,
}: PageProps<"/admin/clients/[uid]">) => {
  const { uid } = await params;
  await requireAdmin(adminClientHref(uid));
  const {
    client,
    plans,
    payments,
    paymentRequests,
    subscriptionRequests,
    requests,
    workItems,
  } = await findClientDetail(uid);
  const clientName = client.displayName ?? client.email;

  return (
    <AdminPage
      title={clientName}
      description={client.email}
      backLink={{ href: routes.adminClients, label: "All clients" }}
    >
      <AdminSection title="Account">
        <ClientSummary client={client} />
      </AdminSection>
      <CollapsibleAdminSection
        title="Work items"
        actions={
          <div className="flex flex-wrap gap-3">
            <ImportWorkItemsDialog
              variant="admin"
              clientName={clientName}
              onPreview={previewClientWorkItemImport.bind(null, client.id)}
              onImport={importClientWorkItems.bind(null, client.id)}
            />
            <AddClientWorkItemDialog
              clientName={clientName}
              onAdd={addWorkItemForClient.bind(null, client.id)}
            />
            {workItems.length > 0 && (
              <DownloadWorkItemsLink
                href={adminClientWorkItemsCsvHref(client.id)}
              />
            )}
          </div>
        }
      >
        <BillableWorkItems
          items={workItems}
          label={`Work items for ${clientName}`}
          emptyMessage="No work items yet. Add one here, or the client adds them from their portal."
          actions={workItemActions}
          billingStates={workItemBillingStates(paymentRequests)}
          clientName={clientName}
          onBill={createClientPaymentRequest.bind(null, client.id)}
        />
      </CollapsibleAdminSection>
      <AdminSection
        title="Payment requests"
        actions={
          <PaymentRequestDialog
            clientName={clientName}
            onCreate={createClientPaymentRequest.bind(null, client.id)}
          />
        }
      >
        <PaymentRequestsTable
          requests={paymentRequests}
          cancelFor={(id) => cancelPaymentRequest.bind(null, id)}
          editing={{
            projects: requests,
            saveFor: (id) => updatePaymentRequest.bind(null, id),
          }}
          emptyMessage="No payment requests yet. List the services you provided and the client pays from their portal."
        />
      </AdminSection>
      <AdminSection
        title="Plan requests"
        actions={
          <PlanRequestDialog
            clientName={clientName}
            onCreate={createClientSubscriptionRequest.bind(null, client.id)}
          />
        }
      >
        <SubscriptionRequestsTable
          requests={subscriptionRequests}
          cancelFor={(id) => cancelSubscriptionRequest.bind(null, id)}
          editing={{
            projects: requests,
            saveFor: (id) => updateSubscriptionRequest.bind(null, id),
          }}
          emptyMessage="No plan requests yet. Set up a monthly plan and the client starts it from their portal."
        />
      </AdminSection>
      <AdminSection title="Monthly plans">
        <PlansTable
          plans={plans}
          emptyMessage="No monthly plan yet. A plan appears here once the client starts it."
          changeAmountFor={(planId) =>
            changeMonthlyPlanAmount.bind(null, planId)
          }
        />
      </AdminSection>
      <AdminSection title="Payments">
        <RequestPayments
          payments={payments}
          emptyMessage="No payments from this client yet."
        />
      </AdminSection>
      <AdminSection
        title="Project requests"
        actions={
          <AddProjectDialog
            clientName={clientName}
            // Accounts hold no company, so the latest request's is the best guess.
            defaultCompany={requests[0]?.company}
            onAdd={addProjectForClient.bind(null, client.id)}
          />
        }
      >
        {requests.length > 0 ? (
          <RequestsTable requests={requests} />
        ) : (
          <AdminEmptyMessage>
            No projects yet. Add one here, or the client sends a request from
            Start a project.
          </AdminEmptyMessage>
        )}
      </AdminSection>
    </AdminPage>
  );
};

export default AdminClientPage;
