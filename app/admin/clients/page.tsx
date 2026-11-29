import { AdminEmptyMessage } from "@/components/admin/admin-empty-message";
import { AdminPage } from "@/components/admin/admin-page";
import { ClientsTable } from "@/components/admin/clients-table";
import { requireAdmin } from "@/lib/auth/current-user";
import { routes } from "@/lib/routes";
import { privatePageMetadata } from "@/lib/seo/page-metadata";
import { getAdminClientService } from "@/lib/services/admin-client-service";

export const metadata = privatePageMetadata("Clients");

const AdminClientsPage = async () => {
  await requireAdmin(routes.adminClients);
  const clients = await getAdminClientService().listClients();

  return (
    <AdminPage
      title="Clients"
      description="Everyone with an account, newest first. Open one to set up a monthly plan."
    >
      {clients.length > 0 ? (
        <ClientsTable clients={clients} />
      ) : (
        <AdminEmptyMessage>
          No accounts yet. Clients appear here once they sign up.
        </AdminEmptyMessage>
      )}
    </AdminPage>
  );
};

export default AdminClientsPage;
