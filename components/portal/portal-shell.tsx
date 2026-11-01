import { Suspense, type ReactNode } from "react";
import { BrandLink } from "@/components/brand/brand-link";
import { Container } from "@/components/layout/container";
import { PortalNav, PortalNavLinks } from "@/components/portal/portal-nav";

type PortalShellProps = {
  /** The signed-in account and sign-out control. */
  account: ReactNode;
  children: ReactNode;
};

export const PortalShell = ({ account, children }: PortalShellProps) => (
  <>
    <header className="border-b border-border">
      <Container className="flex items-center justify-between gap-4 py-5">
        <BrandLink />
        {account}
      </Container>
      <Container>
        {/* The pathname is unknown while prerendering a dynamic route such as
            a request's detail page, so the nav streams in. */}
        <Suspense fallback={<PortalNavLinks />}>
          <PortalNav />
        </Suspense>
      </Container>
    </header>
    <main className="flex-1 py-12">
      <Container>{children}</Container>
    </main>
  </>
);
