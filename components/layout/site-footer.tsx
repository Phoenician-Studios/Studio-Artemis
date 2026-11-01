import Link from "next/link";
import { Suspense } from "react";
import { Container } from "@/components/layout/container";
import { CopyrightNotice } from "@/components/layout/copyright-notice";
import { legalNavLinks, siteConfig } from "@/lib/site-config";

const footerLinkClassName = "underline transition-colors hover:text-foreground";

export const SiteFooter = () => (
  <footer className="border-t border-border py-8">
    <Container className="flex flex-wrap justify-between gap-4 text-[14px] text-subtle-foreground">
      <Suspense>
        <CopyrightNotice />
      </Suspense>
      <nav aria-label="Legal" className="flex flex-wrap gap-5">
        {legalNavLinks.map((link) => (
          <Link
            key={link.href}
            href={link.href}
            className={footerLinkClassName}
          >
            {link.label}
          </Link>
        ))}
        <span>
          {siteConfig.location} ·{" "}
          <a
            href={`mailto:${siteConfig.email}`}
            className={footerLinkClassName}
          >
            {siteConfig.email}
          </a>
        </span>
      </nav>
      <p className="basis-full text-[13px]">{siteConfig.registration}</p>
    </Container>
  </footer>
);
