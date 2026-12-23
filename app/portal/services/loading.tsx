import { PortalPageSkeleton } from "@/components/portal/portal-page-skeleton";

// Its own boundary, so opening the page from the nav shows the skeleton at
// once instead of blocking on the session check.
const PortalServicesLoading = () => <PortalPageSkeleton />;

export default PortalServicesLoading;
