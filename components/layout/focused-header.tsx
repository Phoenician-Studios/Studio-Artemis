import Link from "next/link";
import { BrandLink } from "@/components/brand/brand-link";
import { Container } from "@/components/layout/container";
import { routes } from "@/lib/routes";

// For single-task pages like the intake wizard: no nav to pull visitors away.
export const FocusedHeader = () => (
  <header>
    <Container className="flex flex-wrap items-center justify-between gap-4 py-4 sm:py-6">
      <BrandLink />
      <Link
        href={routes.home}
        className="text-[15px] text-muted-foreground transition-colors hover:text-foreground"
      >
        Back to site
      </Link>
    </Container>
  </header>
);
