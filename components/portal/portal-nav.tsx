"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { routes } from "@/lib/routes";
import { portalNavLinks } from "@/lib/site-config";
import { cn } from "@/lib/utils";

// The overview is every page's parent, so it only matches exactly.
const isCurrentSection = (pathname: string, href: string) =>
  pathname === href ||
  (href !== routes.portal && pathname.startsWith(`${href}/`));

type PortalNavLinksProps = { pathname?: string };

// Without a pathname (the prerendered fallback) no link is marked current.
export const PortalNavLinks = ({ pathname }: PortalNavLinksProps) => (
  <nav aria-label="Portal" className="-mb-px flex gap-6 overflow-x-auto">
    {portalNavLinks.map((link) => {
      const isCurrent =
        pathname !== undefined && isCurrentSection(pathname, link.href);
      return (
        <Link
          key={link.href}
          href={link.href}
          aria-current={isCurrent ? "page" : undefined}
          className={cn(
            "border-b-2 py-3 text-[15px] whitespace-nowrap transition-colors",
            isCurrent
              ? "border-primary text-foreground"
              : "border-transparent text-muted-foreground hover:text-foreground",
          )}
        >
          {link.label}
        </Link>
      );
    })}
  </nav>
);

export const PortalNav = () => <PortalNavLinks pathname={usePathname()} />;
