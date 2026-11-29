import { Suspense, type ReactNode } from "react";
import { AdminNav, AdminNavLinks } from "@/components/admin/admin-nav";
import { AppShell } from "@/components/app-shell/app-shell";
import { CurrentAccount } from "@/components/app-shell/current-account";
import { BrandLink } from "@/components/brand/brand-link";

export const AdminShell = ({ children }: { children: ReactNode }) => (
  <AppShell
    brand={<BrandLink />}
    nav={
      // The pathname is unknown while prerendering a request's detail page,
      // so the nav streams in.
      <Suspense fallback={<AdminNavLinks />}>
        <AdminNav />
      </Suspense>
    }
    account={<CurrentAccount area="admin" />}
  >
    {children}
  </AppShell>
);
