import { PhoneIcon } from "@heroicons/react/24/outline";
import Link from "next/link";
import type { ReactNode } from "react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { freeQuoteLink, mainNavLinks, siteConfig } from "@/lib/site-config";

const callLabel = "Call us";

type SiteNavProps = {
  /** Links to the pricing page, which only exists while prices are public. */
  showPricing: boolean;
  /** Sign in or Portal, depending on the session. */
  accountLink: ReactNode;
  className?: string;
  /** Called after any link is chosen, e.g. to close the mobile menu. */
  onNavigate?: () => void;
};

export const SiteNav = ({
  showPricing,
  accountLink,
  className,
  onNavigate,
}: SiteNavProps) => (
  <nav aria-label="Main" className={cn("flex text-[15px]", className)}>
    {mainNavLinks(showPricing).map((link) => (
      <Link
        key={link.href}
        href={link.href}
        onClick={onNavigate}
        className="whitespace-nowrap text-muted-foreground transition-colors hover:text-foreground"
      >
        {link.label}
      </Link>
    ))}
    <Button asChild variant="outline" size="icon">
      <a
        href={siteConfig.phone.href}
        onClick={onNavigate}
        aria-label={callLabel}
        title={callLabel}
      >
        <PhoneIcon aria-hidden="true" />
      </a>
    </Button>
    {/* The link may be a server component, so the click is caught here. */}
    <span onClick={onNavigate}>{accountLink}</span>
    <Button asChild>
      <Link href={freeQuoteLink.href} onClick={onNavigate}>
        {freeQuoteLink.label}
      </Link>
    </Button>
  </nav>
);
