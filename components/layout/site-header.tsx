import { Suspense } from "react";
import { BrandLink } from "@/components/brand/brand-link";
import { AccountNavLink } from "@/components/layout/account-nav-link";
import { Container } from "@/components/layout/container";
import { MobileNav } from "@/components/layout/mobile-nav";
import { SessionAccountLink } from "@/components/layout/session-account-link";
import { SiteNav } from "@/components/layout/site-nav";

// Reading the cookie is dynamic, so it streams in behind a signed-out default
// and the rest of the page stays prerendered.
const accountLink = (
  <Suspense fallback={<AccountNavLink isSignedIn={false} />}>
    <SessionAccountLink />
  </Suspense>
);

export const SiteHeader = () => (
  <header>
    <Container className="flex items-center justify-between gap-4 py-4 sm:py-6">
      <BrandLink />
      <SiteNav
        accountLink={accountLink}
        className="hidden items-center gap-6 lg:flex xl:gap-7"
      />
      <div className="lg:hidden">
        <MobileNav accountLink={accountLink} />
      </div>
    </Container>
  </header>
);
