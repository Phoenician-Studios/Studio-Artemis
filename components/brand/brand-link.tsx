import Link from "next/link";
import { LogoMark } from "@/components/brand/logo-mark";
import { cn } from "@/lib/utils";
import { routes } from "@/lib/routes";
import { siteConfig } from "@/lib/site-config";

type BrandLinkProps = {
  className?: string;
};

export const BrandLink = ({ className }: BrandLinkProps) => (
  <Link
    href={routes.home}
    className={cn(
      "flex items-center gap-3 rounded-full text-foreground",
      className,
    )}
  >
    <LogoMark className="size-9 text-primary" />
    <span className="font-heading text-xl font-bold tracking-[0.02em]">
      {siteConfig.name}
    </span>
  </Link>
);
