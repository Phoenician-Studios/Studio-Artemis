import { BrandLink } from "@/components/brand/brand-link";
import { Container } from "@/components/layout/container";
import { MobileNav } from "@/components/layout/mobile-nav";
import { SiteNav } from "@/components/layout/site-nav";

export const SiteHeader = () => (
  <header>
    <Container className="flex items-center justify-between gap-4 py-6">
      <BrandLink />
      <SiteNav className="hidden items-center gap-7 lg:flex" />
      <div className="lg:hidden">
        <MobileNav />
      </div>
    </Container>
  </header>
);
