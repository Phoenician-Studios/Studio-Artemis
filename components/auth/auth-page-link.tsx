"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { Suspense, type ReactNode } from "react";
import { withReturnTo } from "@/lib/routes";

type AuthPageLinkProps = {
  href: string;
  children: ReactNode;
};

const linkClassName = "text-primary hover:underline";

const LinkKeepingReturnPath = ({ href, children }: AuthPageLinkProps) => {
  const next = useSearchParams().get("next");
  return (
    <Link href={withReturnTo(href, next)} className={linkClassName}>
      {children}
    </Link>
  );
};

/**
 * Links between sign-in and sign-up, carrying `?next=` along. Reading the query
 * suspends during prerendering, so the plain link stands in until hydration.
 */
export const AuthPageLink = ({ href, children }: AuthPageLinkProps) => (
  <Suspense
    fallback={
      <Link href={href} className={linkClassName}>
        {children}
      </Link>
    }
  >
    <LinkKeepingReturnPath href={href}>{children}</LinkKeepingReturnPath>
  </Suspense>
);
