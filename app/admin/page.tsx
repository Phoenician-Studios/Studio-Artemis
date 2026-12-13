import Link from "next/link";
import { AdminEmptyMessage } from "@/components/admin/admin-empty-message";
import { AdminPage } from "@/components/admin/admin-page";
import { AdminSection } from "@/components/admin/admin-section";
import { AdminWorkItemsTable } from "@/components/admin/admin-work-items-table";
import { RequestStatusFilter } from "@/components/admin/request-status-filter";
import { RequestsTable } from "@/components/admin/requests-table";
import { WorkItemFilterLinks } from "@/components/admin/work-item-filter-links";
import { RequestsTabs } from "@/components/navigation/requests-tabs";
import { requireAdmin } from "@/lib/auth/current-user";
import { requestStatusLabel } from "@/lib/content/request-statuses";
import { adminClientHref, adminRequestsTabHref } from "@/lib/routes";
import { privatePageMetadata } from "@/lib/seo/page-metadata";
import { getAdminRequestService } from "@/lib/services/admin-request-service";
import { getWorkItemService } from "@/lib/services/work-item-service";
import type { ProjectRequestStatus } from "@/lib/types/models";
import { requestStatusFilterSchema } from "@/lib/validation/admin";
import { parseRequestsTab } from "@/lib/validation/requests-tab";
import { workItemFiltersSchema } from "@/lib/validation/work-item";
import { workItemActions } from "./work-item-row-actions";

export const metadata = privatePageMetadata("Requests");

type SearchParams = Awaited<PageProps<"/admin">["searchParams"]>;

const emptyRequestsMessage = (status?: ProjectRequestStatus) =>
  status
    ? `No ${requestStatusLabel(status).toLowerCase()} requests yet.`
    : "No project requests yet. They appear here as soon as someone sends the Start a project form.";

const noWorkItemsMessage =
  "No work items yet. Clients add them from their portal, and you can add them from a client's page.";

const unmatchedWorkItemsMessage = "No work items match these filters.";

const renderProjectsTab = async (searchParams: SearchParams) => {
  const status = requestStatusFilterSchema.parse(searchParams.status);
  const requests = await getAdminRequestService().listRequests(status);

  return (
    <>
      <RequestStatusFilter current={status} />
      {requests.length > 0 ? (
        <RequestsTable requests={requests} />
      ) : (
        <AdminEmptyMessage>{emptyRequestsMessage(status)}</AdminEmptyMessage>
      )}
    </>
  );
};

const renderChangesTab = async (searchParams: SearchParams) => {
  const filters = workItemFiltersSchema.parse(searchParams);
  const { clients, groups, billingStates } =
    await getWorkItemService().listWorkItemsByClient(filters);

  return (
    <>
      {clients.length === 0 ? (
        <AdminEmptyMessage>{noWorkItemsMessage}</AdminEmptyMessage>
      ) : (
        <WorkItemFilterLinks current={filters} clients={clients} />
      )}
      {clients.length > 0 && groups.length === 0 && (
        <AdminEmptyMessage>{unmatchedWorkItemsMessage}</AdminEmptyMessage>
      )}
      {groups.map(({ uid, name, items }) => (
        <AdminSection
          key={uid}
          title={
            <Link href={adminClientHref(uid)} className="hover:text-primary">
              {name}
            </Link>
          }
        >
          <AdminWorkItemsTable
            items={items}
            label={`Work items for ${name}`}
            emptyMessage={unmatchedWorkItemsMessage}
            actions={workItemActions}
            billingStates={billingStates}
          />
        </AdminSection>
      ))}
    </>
  );
};

const AdminRequestsPage = async ({ searchParams }: PageProps<"/admin">) => {
  const params = await searchParams;
  const tab = parseRequestsTab(params.tab);
  await requireAdmin(adminRequestsTabHref(tab));
  // Only the open tab's list is read.
  const tabContent =
    tab === "changes"
      ? await renderChangesTab(params)
      : await renderProjectsTab(params);

  return (
    <AdminPage
      title="Requests"
      description="Project requests from Start a project, and every client's changes and bug reports."
    >
      <RequestsTabs current={tab} hrefFor={adminRequestsTabHref} />
      {tabContent}
    </AdminPage>
  );
};

export default AdminRequestsPage;
