import Link from "next/link";
import { Container } from "@/components/layout/container";
import { CustomerStory } from "@/components/marketing/customer-story";
import { headingIdFor } from "@/components/marketing/section";
import { Button } from "@/components/ui/button";
import { heroContent } from "@/lib/content/hero";
import { homePricingSectionId, routes } from "@/lib/routes";
import { contactLink } from "@/lib/site-config";

type HeroSectionProps = {
  /** Whether the page has a pricing section to jump to. */
  showPricing: boolean;
};

export const HeroSection = ({ showPricing }: HeroSectionProps) => (
  <section id="top" aria-labelledby={headingIdFor("top")}>
    <Container className="flex flex-col gap-12 pt-10 pb-14 sm:pt-14 lg:gap-16 lg:pb-15">
      <div className="flex flex-col gap-7 lg:gap-9">
        <h1
          id={headingIdFor("top")}
          className="max-w-[980px] font-heading text-[clamp(42px,8vw,84px)] leading-[1.04] font-bold tracking-[-0.02em] text-balance"
        >
          {heroContent.headlineLead}{" "}
          <span className="text-primary">{heroContent.headlineAccent}</span>
        </h1>
        <div className="flex flex-wrap items-end justify-between gap-8">
          <p className="max-w-[640px] text-lg text-muted-foreground sm:text-xl">
            {heroContent.description}
          </p>
          <div className="flex w-full flex-col gap-3 sm:w-auto sm:flex-row sm:gap-3.5">
            <Button asChild size="lg">
              {showPricing ? (
                <a href={`#${homePricingSectionId}`}>See our prices</a>
              ) : (
                <Link href={contactLink.href}>{contactLink.label}</Link>
              )}
            </Button>
            <Button asChild size="lg" variant="outline">
              <Link href={routes.services}>See what is included</Link>
            </Button>
          </div>
        </div>
      </div>
      <CustomerStory />
    </Container>
  </section>
);
