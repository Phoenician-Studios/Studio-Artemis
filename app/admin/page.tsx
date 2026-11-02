import { AdminPage } from "@/components/admin/admin-page";
import { RequestStatusFilter } from "@/components/admin/request-status-filter";
import { RequestsTable } from "@/components/admin/requests-table";
import { requireAdmin } from "@/lib/auth/current-user";
import { requestStatusLabel } from "@/lib/content/request-statuses";
import { routes } from "@/lib/routes";
import { privatePageMetadata } from "@/lib/seo/page-metadata";
import { getAdminRequestService } from "@/lib/services/admin-request-service";
import type { ProjectRequestStatus } from "@/lib/types/models";
import { requestStatusFilterSchema } from "@/lib/validation/admin";

export const metadata = privatePageMetadata("Admin");

const emptyMessage = (status?: ProjectRequestStatus) =>
  status
    ? `No ${requestStatusLabel(status).toLowerCase()} requests yet.`
    : "No project requests yet. They appear here as soon as someone sends the Start a project form.";

const AdminRequestsPage = async ({ searchParams }: PageProps<"/admin">) => {
  await requireAdmin(routes.admin);
  const status = requestStatusFilterSchema.parse((await searchParams).status);
  const requests = await getAdminRequestService().listRequests(status);

  return (
    <AdminPage
      title="Project requests"
      description="Everything sent through Start a project, newest first."
    >
      <RequestStatusFilter current={status} />
      {requests.length > 0 ? (
        <RequestsTable requests={requests} />
      ) : (
        <p className="rounded-2xl border border-dashed border-input bg-card px-6 py-12 text-center text-muted-foreground sm:py-16">
          {emptyMessage(status)}
        </p>
      )}
    </AdminPage>
  );
};

export default AdminRequestsPage;
