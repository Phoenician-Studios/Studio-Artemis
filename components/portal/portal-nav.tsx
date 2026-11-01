"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { cn } from "@/lib/utils";
import { portalNavLinks } from "@/lib/site-config";

export const PortalNav = () => {
  const pathname = usePathname();

  return (
    <nav aria-label="Portal" className="-mb-px flex gap-6 overflow-x-auto">
      {portalNavLinks.map((link) => {
        const isCurrent = pathname === link.href;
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
};
