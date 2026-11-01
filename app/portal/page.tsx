import { RocketLaunchIcon } from "@heroicons/react/24/outline";
import type { Metadata } from "next";
import Link from "next/link";
import { EmptyState } from "@/components/portal/empty-state";
import { PortalPage } from "@/components/portal/portal-page";
import { Button } from "@/components/ui/button";
import { requireUser } from "@/lib/auth/current-user";
import { routes } from "@/lib/routes";
import { startProjectLink } from "@/lib/site-config";

export const metadata: Metadata = { title: "Portal" };

const PortalOverviewPage = async () => {
  const user = await requireUser(routes.portal);
  const greeting = user.name ? `Welcome, ${user.name}` : "Welcome";

  return (
    <PortalPage
      title={greeting}
      description="Your project requests, payments and plan, all in one place."
    >
      <EmptyState
        icon={RocketLaunchIcon}
        title="Nothing here yet"
        description="Start a project and your requests, payments and plan will show up here."
        action={
          <Button asChild>
            <Link href={startProjectLink.href}>{startProjectLink.label}</Link>
          </Button>
        }
      />
    </PortalPage>
  );
};

export default PortalOverviewPage;
