"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { Suspense, type ReactNode } from "react";
import { withReturnTo } from "@/lib/routes";
import { cn } from "@/lib/utils";

type AuthPageLinkProps = {
  href: string;
  className?: string;
  children: ReactNode;
};

// Underlined so the link stands out from the sentence without relying on color.
export const authLinkClassName =
  "text-primary underline underline-offset-4 hover:text-primary-hover";

const LinkKeepingReturnPath = ({
  href,
  className,
  children,
}: AuthPageLinkProps) => {
  const next = useSearchParams().get("next");
  return (
    <Link
      href={withReturnTo(href, next)}
      className={cn(authLinkClassName, className)}
    >
      {children}
    </Link>
  );
};

/**
 * Links between the auth pages, carrying `?next=` along. Reading the query
 * suspends during prerendering, so the plain link stands in until hydration.
 */
export const AuthPageLink = ({
  href,
  className,
  children,
}: AuthPageLinkProps) => (
  <Suspense
    fallback={
      <Link href={href} className={cn(authLinkClassName, className)}>
        {children}
      </Link>
    }
  >
    <LinkKeepingReturnPath href={href} className={className}>
      {children}
    </LinkKeepingReturnPath>
  </Suspense>
);
