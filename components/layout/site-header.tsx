import { Suspense } from "react";
import { BrandLink } from "@/components/brand/brand-link";
import { AccountNavLink } from "@/components/layout/account-nav-link";
import { Container } from "@/components/layout/container";
import { MobileNav } from "@/components/layout/mobile-nav";
import { SessionAccountLink } from "@/components/layout/session-account-link";
import { SiteNav } from "@/components/layout/site-nav";
import { ThemeToggle } from "@/components/theme/theme-toggle";

// Reading the cookie is dynamic, so it streams in behind a signed-out default
// and the rest of the page stays prerendered.
const accountLink = (
  <Suspense fallback={<AccountNavLink isSignedIn={false} />}>
    <SessionAccountLink />
  </Suspense>
);

type SiteHeaderProps = { showPricing: boolean };

// Sticky with a fixed height (--site-header-height in globals.css), so
// in-page anchors can stop just below it.
export const SiteHeader = ({ showPricing }: SiteHeaderProps) => (
  <header className="sticky top-0 z-40 h-(--site-header-height) border-b border-border bg-background/85 backdrop-blur-md">
    <Container className="flex h-full items-center justify-between gap-4">
      <BrandLink />
      <div className="flex items-center gap-3 lg:gap-6 xl:gap-7">
        <SiteNav
          showPricing={showPricing}
          accountLink={accountLink}
          className="hidden items-center gap-6 lg:flex xl:gap-7"
        />
        {/* Outside the menu, so phones can switch without opening it. The
            narrowest phones have no room beside the brand and use the menu's. */}
        <ThemeToggle iconOnly className="hidden min-[24rem]:inline-grid" />
        <div className="lg:hidden">
          <MobileNav showPricing={showPricing} accountLink={accountLink} />
        </div>
      </div>
    </Container>
  </header>
);
