import { grantAdminAccess } from "@/app/admin/settings/actions";
import { AdminPage } from "@/components/admin/admin-page";
import { AdminSection } from "@/components/admin/admin-section";
import { AdminsList } from "@/components/admin/admins-list";
import { GrantAdminForm } from "@/components/admin/grant-admin-form";
import { requireAdmin } from "@/lib/auth/current-user";
import { routes } from "@/lib/routes";
import { privatePageMetadata } from "@/lib/seo/page-metadata";
import { getAdminClientService } from "@/lib/services/admin-client-service";

export const metadata = privatePageMetadata("Settings");

const AdminSettingsPage = async () => {
  const { uid } = await requireAdmin(routes.adminSettings);
  const admins = await getAdminClientService().listAdmins();

  return (
    <AdminPage
      title="Settings"
      description="Who can use the admin area. Admins see every client, request and payment."
    >
      <AdminSection title="Admins">
        <AdminsList admins={admins} currentUid={uid} />
      </AdminSection>
      <AdminSection title="Add an admin">
        <GrantAdminForm onGrant={grantAdminAccess} />
      </AdminSection>
    </AdminPage>
  );
};

export default AdminSettingsPage;
