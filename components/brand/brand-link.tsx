import Link from "next/link";
import { Wordmark } from "@/components/brand/wordmark";
import { cn } from "@/lib/utils";
import { routes } from "@/lib/routes";

export const brandLinkClassName = "flex shrink-0 items-center text-foreground";

// The logo, for headers that wrap it in their own link.
export const BrandLockup = () => (
  <Wordmark detail="compact" className="h-12 w-auto sm:h-14" />
);

type BrandLinkProps = {
  className?: string;
};

export const BrandLink = ({ className }: BrandLinkProps) => (
  <Link href={routes.home} className={cn(brandLinkClassName, className)}>
    <BrandLockup />
  </Link>
);
