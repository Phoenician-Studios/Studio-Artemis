import { Suspense, type ReactNode } from "react";
import { AppShell } from "@/components/app-shell/app-shell";
import { CurrentAccount } from "@/components/app-shell/current-account";
import { BrandLink } from "@/components/brand/brand-link";
import { PortalNav, PortalNavLinks } from "@/components/portal/portal-nav";

export const PortalShell = ({ children }: { children: ReactNode }) => (
  <AppShell
    brand={<BrandLink />}
    nav={
      // The pathname is unknown while prerendering a dynamic route such as a
      // request's detail page, so the nav streams in.
      <Suspense fallback={<PortalNavLinks />}>
        <PortalNav />
      </Suspense>
    }
    account={<CurrentAccount area="portal" />}
  >
    {children}
  </AppShell>
);
