"use client";

import { WrenchScrewdriverIcon } from "@heroicons/react/24/outline";
import Link from "next/link";
import { useCloseSidebar } from "@/components/app-shell/use-app-sidebar";
import { Button } from "@/components/ui/button";
import { routes } from "@/lib/routes";

// Admins sign in to the client portal like everyone else; this is their way
// into the admin area. Like the nav links it closes the mobile drawer, which
// Next would otherwise restore open when the admin comes back to the portal.
export const AdminAreaLink = () => {
  const closeSidebar = useCloseSidebar();
  return (
    <Button asChild variant="outline" size="sm">
      <Link href={routes.admin} onClick={closeSidebar}>
        <WrenchScrewdriverIcon aria-hidden className="size-4" />
        Admin
      </Link>
    </Button>
  );
};
