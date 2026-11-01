import { PortalPageSkeleton } from "@/components/portal/portal-page-skeleton";

// A segment-level boundary, so navigating between portal pages shows the
// skeleton instantly while each page verifies the session.
const PortalLoading = () => <PortalPageSkeleton />;

export default PortalLoading;
