import { PortalPageSkeleton } from "@/components/portal/portal-page-skeleton";

// Its own boundary, so opening billing from another portal page shows the
// skeleton at once instead of blocking on the session check.
const PortalBillingLoading = () => <PortalPageSkeleton />;

export default PortalBillingLoading;
