"use client";

import {
  ArrowTopRightOnSquareIcon,
  WrenchScrewdriverIcon,
} from "@heroicons/react/24/outline";
import Link from "next/link";
import { useCloseSidebar } from "@/components/app-shell/use-app-sidebar";
import { Button } from "@/components/ui/button";
import { routes } from "@/lib/routes";

export type AppArea = "admin" | "portal";

const areaLinks = {
  admin: { label: "Admin", href: routes.admin, icon: WrenchScrewdriverIcon },
  portal: {
    label: "Client portal",
    href: routes.portal,
    icon: ArrowTopRightOnSquareIcon,
  },
} as const satisfies Record<AppArea, unknown>;

// Lets an admin move between the client portal and the admin area. Like the
// nav links it closes the mobile drawer, which Next would otherwise restore
// open when the admin comes back.
export const AreaSwitchLink = ({ to }: { to: AppArea }) => {
  const closeSidebar = useCloseSidebar();
  const { label, href, icon: Icon } = areaLinks[to];
  return (
    <Button asChild variant="outline" size="sm">
      <Link href={href} onClick={closeSidebar}>
        <Icon aria-hidden className="size-4" />
        {label}
      </Link>
    </Button>
  );
};
