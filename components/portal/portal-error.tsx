import { ExclamationTriangleIcon } from "@heroicons/react/24/outline";
import { EmptyState } from "@/components/portal/empty-state";
import { Button } from "@/components/ui/button";
import { siteConfig } from "@/lib/site-config";

type PortalErrorProps = { retry: () => void };

export const PortalError = ({ retry }: PortalErrorProps) => (
  <EmptyState
    icon={ExclamationTriangleIcon}
    title="We couldn't load this page"
    description={`Something went wrong on our side. Try again, or email ${siteConfig.email} if it keeps happening.`}
    action={<Button onClick={retry}>Try again</Button>}
  />
);
