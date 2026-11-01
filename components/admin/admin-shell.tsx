import type { ReactNode } from "react";
import Link from "next/link";
import { BrandLink } from "@/components/brand/brand-link";
import { Container } from "@/components/layout/container";
import { Badge } from "@/components/ui/badge";
import { routes } from "@/lib/routes";

export const AdminShell = ({ children }: { children: ReactNode }) => (
  <>
    <header className="border-b border-border">
      <Container className="flex flex-wrap items-center justify-between gap-x-4 gap-y-3 py-5">
        <div className="flex items-center gap-3">
          <BrandLink />
          <Badge variant="outline">Admin</Badge>
        </div>
        <Link
          href={routes.portal}
          className="text-[15px] whitespace-nowrap text-muted-foreground transition-colors hover:text-foreground"
        >
          Client portal
        </Link>
      </Container>
    </header>
    <main className="flex-1 py-12">
      <Container>{children}</Container>
    </main>
  </>
);
