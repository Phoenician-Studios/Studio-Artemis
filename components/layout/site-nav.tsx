import Link from "next/link";
import type { ReactNode } from "react";
import { PhoneLink } from "@/components/layout/phone-link";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { freeQuoteLink, mainNavLinks, siteConfig } from "@/lib/site-config";

const callLabel = `Call ${siteConfig.phone.display}`;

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
      aria-label={callLabel}
      title={callLabel}
      // The bar has room for the number from xl; the mobile menu always does.
      numberClassName="lg:sr-only xl:not-sr-only"
      className="font-semibold whitespace-nowrap text-foreground transition-colors hover:text-primary"
    />
    {/* The link may be a server component, so the click is caught here. */}
    <span onClick={onNavigate}>{accountLink}</span>
    <Button asChild>
      <Link href={freeQuoteLink.href} onClick={onNavigate}>
        {freeQuoteLink.label}
      </Link>
    </Button>
  </nav>
);
