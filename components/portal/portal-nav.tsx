"use client";

import { usePathname } from "next/navigation";
import { SidebarNav, type NavCounts } from "@/components/app-shell/sidebar-nav";
import { portalNavLinks } from "@/lib/site-config";

type PortalNavLinksProps = { pathname?: string; counts?: NavCounts };

// Without a pathname (the prerendered fallback) no link is marked current.
export const PortalNavLinks = ({ pathname, counts }: PortalNavLinksProps) => (
  <SidebarNav
    label="Portal"
    links={portalNavLinks}
    pathname={pathname}
    counts={counts}
  />
);

export const PortalNav = ({ counts }: { counts?: NavCounts }) => (
  <PortalNavLinks pathname={usePathname()} counts={counts} />
);
