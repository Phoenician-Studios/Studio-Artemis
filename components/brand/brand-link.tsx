import Link from "next/link";
import { LogoMark } from "@/components/brand/logo-mark";
import { cn } from "@/lib/utils";
import { routes } from "@/lib/routes";
import { siteConfig } from "@/lib/site-config";

export const brandLinkClassName = "flex items-center gap-3 text-foreground";

// The logo and wordmark, for headers that wrap them in their own link.
export const BrandLockup = () => (
  <>
    <LogoMark className="size-9 text-primary" />
    <span className="font-heading text-xl font-bold tracking-[0.02em] whitespace-nowrap">
      {siteConfig.name}
    </span>
  </>
);

type BrandLinkProps = {
  className?: string;
};

export const BrandLink = ({ className }: BrandLinkProps) => (
  <Link href={routes.home} className={cn(brandLinkClassName, className)}>
    <BrandLockup />
  </Link>
);
