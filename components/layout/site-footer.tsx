import Link from "next/link";
import { Container } from "@/components/layout/container";
import { CurrentCopyrightNotice } from "@/components/layout/current-copyright-notice";
import { PhoneLink } from "@/components/layout/phone-link";
import {
  legalNavLinks,
  siteConfig,
  websiteDesignLink,
} from "@/lib/site-config";

const footerLinkClassName = "underline transition-colors hover:text-foreground";

export const SiteFooter = () => (
  <footer
    data-theme="dark"
    className="border-t border-input bg-background py-8 text-foreground"
  >
    <Container className="flex flex-wrap justify-between gap-4 text-[14px] text-muted-foreground">
      <CurrentCopyrightNotice />
      <Link href={websiteDesignLink.href} className={footerLinkClassName}>
        {websiteDesignLink.label}
      </Link>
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
          {siteConfig.location} · <PhoneLink className={footerLinkClassName} />{" "}
          ·{" "}
          <a
            href={`mailto:${siteConfig.email}`}
            className={footerLinkClassName}
          >
            {siteConfig.email}
          </a>
        </span>
      </nav>
      <p className="basis-full text-[13px]">
        {siteConfig.registration} {siteConfig.trademarkNotice}
      </p>
    </Container>
  </footer>
);
