import { AdminEmptyMessage } from "@/components/admin/admin-empty-message";
import { AdminPage } from "@/components/admin/admin-page";
import { CallsTable } from "@/components/admin/calls-table";
import { requireAdmin } from "@/lib/auth/current-user";
import { routes } from "@/lib/routes";
import { privatePageMetadata } from "@/lib/seo/page-metadata";
import { getAdminCallService } from "@/lib/services/admin-call-service";

export const metadata = privatePageMetadata("Receptionist calls");

const AdminCallsPage = async () => {
  await requireAdmin(routes.adminCalls);
  const calls = await getAdminCallService().listCalls();

  return (
    <AdminPage
      title="Receptionist calls"
      description="Demo calls with the AI receptionist on the website, newest first."
    >
      {calls.length > 0 ? (
        <CallsTable calls={calls} />
      ) : (
        <AdminEmptyMessage>
          No calls yet. They appear here as soon as someone calls the
          receptionist on the AI assistants page.
        </AdminEmptyMessage>
      )}
    </AdminPage>
  );
};

export default AdminCallsPage;
