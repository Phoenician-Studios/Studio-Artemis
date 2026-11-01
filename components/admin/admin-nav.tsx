"use client";

import { usePathname } from "next/navigation";
import { SidebarNav } from "@/components/app-shell/sidebar-nav";
import { adminNavLinks } from "@/lib/site-config";

type AdminNavLinksProps = { pathname?: string };

// Without a pathname (the prerendered fallback) no link is marked current.
export const AdminNavLinks = ({ pathname }: AdminNavLinksProps) => (
  <SidebarNav label="Admin" links={adminNavLinks} pathname={pathname} />
);

export const AdminNav = () => <AdminNavLinks pathname={usePathname()} />;
