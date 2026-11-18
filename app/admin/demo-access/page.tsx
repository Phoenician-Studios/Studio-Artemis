import {
  createDemoLink,
  declineDemoRequest,
  revokeDemoGrant,
  unlockDemoOnAccount,
} from "@/app/admin/demo-access/actions";
import { AdminEmptyMessage } from "@/components/admin/admin-empty-message";
import { AdminPage } from "@/components/admin/admin-page";
import {
  DemoAccessRequestCard,
  type DemoAccessActions,
} from "@/components/admin/demo-access-request-card";
import { requireAdmin } from "@/lib/auth/current-user";
import { routes } from "@/lib/routes";
import { privatePageMetadata } from "@/lib/seo/page-metadata";
import { getDemoAccessService } from "@/lib/services/demo-access-service";

export const metadata = privatePageMetadata("Demo access");

const actions: DemoAccessActions = {
  unlockOnAccount: unlockDemoOnAccount,
  createLink: createDemoLink,
  decline: declineDemoRequest,
  revoke: revokeDemoGrant,
};

const AdminDemoAccessPage = async () => {
  // Verifying the session binds the render to the request, so reading the
  // clock below is allowed.
  await requireAdmin(routes.adminDemoAccess);
  const entries = await getDemoAccessService().listRequests();
  const now = new Date();

  return (
    <AdminPage
      title="Demo access"
      description="Requests to try the receptionist on the phone and in chat, newest first. Unlock a demo on the requester's account or send them a private link."
    >
      {entries.length > 0 ? (
        <div className="flex flex-col gap-6">
          {entries.map(({ request, grants }) => (
            <DemoAccessRequestCard
              key={request.id}
              request={request}
              grants={grants}
              now={now}
              actions={actions}
            />
          ))}
        </div>
      ) : (
        <AdminEmptyMessage>
          No demo requests yet. They appear here when someone asks for the phone
          and chat demo on the AI assistants page or during a call.
        </AdminEmptyMessage>
      )}
    </AdminPage>
  );
};

export default AdminDemoAccessPage;
