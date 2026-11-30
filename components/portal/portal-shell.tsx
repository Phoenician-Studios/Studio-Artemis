import { Suspense, type ReactNode } from "react";
import { AppShell } from "@/components/app-shell/app-shell";
import { CurrentAccount } from "@/components/app-shell/current-account";
import { BrandLink } from "@/components/brand/brand-link";
import { CurrentPortalNav } from "@/components/portal/current-portal-nav";
import { PortalNavLinks } from "@/components/portal/portal-nav";

export const PortalShell = ({ children }: { children: ReactNode }) => (
  <AppShell
    brand={<BrandLink />}
    nav={
      // The session and the pathname are unknown while prerendering, so the
      // nav, with its count of payments due, streams in.
      <Suspense fallback={<PortalNavLinks />}>
        <CurrentPortalNav />
      </Suspense>
    }
    account={<CurrentAccount area="portal" />}
  >
    {children}
  </AppShell>
);
