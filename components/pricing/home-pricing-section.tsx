import Link from "next/link";
import { Section, SectionHeading } from "@/components/marketing/section";
import { CompletePackageCard } from "@/components/pricing/complete-package-card";
import { ExtraCostNotes } from "@/components/pricing/extra-cost-notes";
import { PricePlanner } from "@/components/pricing/price-planner";
import { WebsiteDetailsSection } from "@/components/pricing/website-details-section";
import { Button } from "@/components/ui/button";
import { monthlyItems } from "@/lib/content/price-list";
import { formatUsd } from "@/lib/format/currency";
import { homePricingSectionId, routes } from "@/lib/routes";

/** Shown once prices are public. */
export const HomePricingSection = () => (
  <>
    <Section
      id={homePricingSectionId}
      containerClassName="flex flex-col gap-10"
    >
      <div className="flex flex-wrap items-end justify-between gap-5">
        <SectionHeading sectionId={homePricingSectionId}>
          Clear prices, in writing
        </SectionHeading>
        <p className="max-w-[500px] text-lg text-muted-foreground">
          Pay once for setup. Every website comes with hosting on our servers
          for {formatUsd(monthlyItems.hosting.priceCents)} a month. Everything
          else monthly is optional.
        </p>
      </div>
      <CompletePackageCard headingLevel="h3" />
      <PricePlanner cardClassName="bg-card" />
      <ExtraCostNotes />
      <div className="flex flex-wrap items-center justify-between gap-x-8 gap-y-4">
        <p className="text-muted-foreground">
          Prices marked “from” depend on how much you need. You get the exact
          price in writing before we start.
        </p>
        <Button asChild variant="outline">
          <Link href={routes.pricing}>See full pricing</Link>
        </Button>
      </div>
    </Section>
    <WebsiteDetailsSection />
  </>
);
