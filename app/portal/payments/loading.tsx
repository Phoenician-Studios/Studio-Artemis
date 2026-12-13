import { PortalPageSkeleton } from "@/components/portal/portal-page-skeleton";

// Its own boundary, so opening the payments from another portal page shows
// the skeleton at once instead of blocking on the session check.
const PortalPaymentsLoading = () => <PortalPageSkeleton />;

export default PortalPaymentsLoading;
