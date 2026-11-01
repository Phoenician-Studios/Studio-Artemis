"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { Suspense, type ReactNode } from "react";
import { withReturnTo } from "@/lib/routes";

type AuthPageLinkProps = {
  href: string;
  children: ReactNode;
};

// Underlined so the link stands out from the sentence without relying on color.
const linkClassName =
  "text-primary underline underline-offset-4 hover:text-primary-hover";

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
