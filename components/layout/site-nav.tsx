import Link from "next/link";
import type { ReactNode } from "react";
import { PhoneLink } from "@/components/layout/phone-link";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { mainNavLinks, startProjectLink } from "@/lib/site-config";

type SiteNavProps = {
  /** Sign in or Portal, depending on the session. */
  accountLink: ReactNode;
  className?: string;
  /** Called after any link is chosen, e.g. to close the mobile menu. */
  onNavigate?: () => void;
};

export const SiteNav = ({
  accountLink,
  className,
  onNavigate,
}: SiteNavProps) => (
  <nav aria-label="Main" className={cn("flex text-[15px]", className)}>
    {mainNavLinks.map((link) => (
      <Link
        key={link.href}
        href={link.href}
        onClick={onNavigate}
        className="whitespace-nowrap text-muted-foreground transition-colors hover:text-foreground"
      >
        {link.label}
      </Link>
    ))}
    <PhoneLink
      showIcon
      onClick={onNavigate}
      // Desktop shows only the icon until there is room for the number.
      numberClassName="lg:sr-only xl:not-sr-only"
      className="whitespace-nowrap text-muted-foreground transition-colors hover:text-foreground"
    />
    {/* The link may be a server component, so the click is caught here. */}
    <span onClick={onNavigate}>{accountLink}</span>
    <Button asChild>
      <Link href={startProjectLink.href} onClick={onNavigate}>
        {startProjectLink.label}
      </Link>
    </Button>
  </nav>
);
