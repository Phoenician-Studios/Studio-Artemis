import { PortalPageSkeleton } from "@/components/portal/portal-page-skeleton";

// Its own boundary, so navigating from the list to a payment shows the
// skeleton at once instead of blocking on the session check.
const PortalPaymentLoading = () => <PortalPageSkeleton />;

export default PortalPaymentLoading;
