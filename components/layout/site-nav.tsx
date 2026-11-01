import Link from "next/link";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { mainNavLinks, startProjectLink } from "@/lib/site-config";

type SiteNavProps = {
  className?: string;
  /** Called after any link is chosen, e.g. to close the mobile menu. */
  onNavigate?: () => void;
};

export const SiteNav = ({ className, onNavigate }: SiteNavProps) => (
  <nav aria-label="Main" className={cn("flex text-[15px]", className)}>
    {mainNavLinks.map((link) => (
      <Link
        key={link.href}
        href={link.href}
        onClick={onNavigate}
        className="text-muted-foreground transition-colors hover:text-foreground"
      >
        {link.label}
      </Link>
    ))}
    <Button asChild>
      <Link href={startProjectLink.href} onClick={onNavigate}>
        {startProjectLink.label}
      </Link>
    </Button>
  </nav>
);
