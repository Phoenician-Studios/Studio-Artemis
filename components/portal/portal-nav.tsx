"use client";

import { usePathname } from "next/navigation";
import { SidebarNav } from "@/components/app-shell/sidebar-nav";
import { portalNavLinks } from "@/lib/site-config";

type PortalNavLinksProps = { pathname?: string };

// Without a pathname (the prerendered fallback) no link is marked current.
export const PortalNavLinks = ({ pathname }: PortalNavLinksProps) => (
  <SidebarNav label="Portal" links={portalNavLinks} pathname={pathname} />
);

export const PortalNav = () => <PortalNavLinks pathname={usePathname()} />;
