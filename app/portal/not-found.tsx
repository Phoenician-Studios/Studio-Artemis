import { MagnifyingGlassIcon } from "@heroicons/react/24/outline";
import Link from "next/link";
import { EmptyState } from "@/components/portal/empty-state";
import { Button } from "@/components/ui/button";
import { routes } from "@/lib/routes";

const PortalNotFound = () => (
  <EmptyState
    icon={MagnifyingGlassIcon}
    title="We couldn't find that"
    description="It may have been removed, or the link is wrong."
    action={
      <Button asChild variant="outline">
        <Link href={routes.portal}>Back to overview</Link>
      </Button>
    }
  />
);

export default PortalNotFound;
