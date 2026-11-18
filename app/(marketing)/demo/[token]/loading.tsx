import { Container } from "@/components/layout/container";
import { PortalPageSkeleton } from "@/components/portal/portal-page-skeleton";

// The grant is looked up per request, so the page streams in behind this.
const DemoLinkLoading = () => (
  <Container className="py-16 sm:py-24">
    <PortalPageSkeleton />
  </Container>
);

export default DemoLinkLoading;
