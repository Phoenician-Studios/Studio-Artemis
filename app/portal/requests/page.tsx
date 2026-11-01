import { InboxIcon } from "@heroicons/react/24/outline";
import type { Metadata } from "next";
import { EmptyState } from "@/components/portal/empty-state";
import { PortalPage } from "@/components/portal/portal-page";
import { requireUser } from "@/lib/auth/current-user";
import { routes } from "@/lib/routes";

export const metadata: Metadata = { title: "Requests" };

const PortalRequestsPage = async () => {
  await requireUser(routes.portalRequests);

  return (
    <PortalPage
      title="Requests"
      description="Project requests you've sent to the studio."
    >
      <EmptyState
        icon={InboxIcon}
        title="No requests yet"
        description="When you start a project, its request and status appear here."
      />
    </PortalPage>
  );
};

export default PortalRequestsPage;
