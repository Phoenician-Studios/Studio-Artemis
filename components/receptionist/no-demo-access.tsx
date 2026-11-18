import { LockClosedIcon, NoSymbolIcon } from "@heroicons/react/24/outline";
import Link from "next/link";
import { EmptyState } from "@/components/portal/empty-state";
import { Button } from "@/components/ui/button";
import { demoHub } from "@/lib/content/demo-access";
import { demoRequestHref } from "@/lib/routes";

/** An account with no unlocked demo, pointed at the request form. */
export const NoDemoAccess = () => (
  <EmptyState
    icon={LockClosedIcon}
    title={demoHub.emptyTitle}
    description={demoHub.empty}
    action={
      <Button asChild>
        <Link href={demoRequestHref}>{demoHub.emptyAction}</Link>
      </Button>
    }
  />
);

/** A demo link that is unknown, expired or revoked; all look the same. */
export const DemoLinkUnavailable = () => (
  <EmptyState
    icon={NoSymbolIcon}
    title={demoHub.unavailableTitle}
    description={demoHub.unavailable}
    action={
      <Button asChild variant="outline">
        <Link href={demoRequestHref}>{demoHub.emptyAction}</Link>
      </Button>
    }
  />
);
