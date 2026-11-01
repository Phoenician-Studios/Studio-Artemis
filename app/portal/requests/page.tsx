import type { Metadata } from "next";
import { PortalPage } from "@/components/portal/portal-page";
import { RequestList } from "@/components/portal/request-list";
import { requireUser } from "@/lib/auth/current-user";
import { routes } from "@/lib/routes";
import { getClientPortalService } from "@/lib/services/client-portal-service";

export const metadata: Metadata = { title: "Requests" };

const PortalRequestsPage = async () => {
  const user = await requireUser(routes.portalRequests);
  const requests = await getClientPortalService().listRequests(user.uid);

  return (
    <PortalPage
      title="Requests"
      description="Project requests you've sent to the studio."
    >
      <RequestList requests={requests} />
    </PortalPage>
  );
};

export default PortalRequestsPage;
