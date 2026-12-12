import { PortalPageSkeleton } from "@/components/portal/portal-page-skeleton";

// Its own boundary: the portal's boundary sits above the layout that stays
// mounted when moving between portal pages, so without this one a navigation
// here would block on the session check and the tab's list.
const PortalRequestsLoading = () => <PortalPageSkeleton />;

export default PortalRequestsLoading;
