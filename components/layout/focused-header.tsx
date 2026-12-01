import { BrandLockup, brandLinkClassName } from "@/components/brand/brand-link";
import { Container } from "@/components/layout/container";
import { LeaveGuardLink } from "@/components/layout/leave-guard";
import { routes } from "@/lib/routes";

// For single-task pages like the intake wizard: no nav to pull visitors away,
// and both ways out ask first while the page has unsent work.
export const FocusedHeader = () => (
  <header>
    <Container className="flex flex-wrap items-center justify-between gap-4 py-4 sm:py-6">
      <LeaveGuardLink href={routes.home} className={brandLinkClassName}>
        <BrandLockup />
      </LeaveGuardLink>
      <LeaveGuardLink
        href={routes.home}
        className="text-[15px] text-muted-foreground transition-colors hover:text-foreground"
      >
        Back to site
      </LeaveGuardLink>
    </Container>
  </header>
);
