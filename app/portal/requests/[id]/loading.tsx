import { PortalPageSkeleton } from "@/components/portal/portal-page-skeleton";

// Its own boundary, so navigating from the list to a request shows the
// skeleton at once instead of blocking on the session check.
const PortalRequestLoading = () => <PortalPageSkeleton />;

export default PortalRequestLoading;
