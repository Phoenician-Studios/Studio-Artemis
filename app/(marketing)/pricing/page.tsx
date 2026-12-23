import { redirect } from "next/navigation";
import { Container } from "@/components/layout/container";
import { FinalCtaSection } from "@/components/marketing/final-cta-section";
import { QuestionsSection } from "@/components/marketing/questions-section";
import { Section, SectionHeading } from "@/components/marketing/section";
import { ComparisonSection } from "@/components/pricing/comparison-section";
import { CompletePackageCard } from "@/components/pricing/complete-package-card";
import { ExtraCostNotes } from "@/components/pricing/extra-cost-notes";
import { MonthlyCostsSection } from "@/components/pricing/monthly-costs-section";
import { PricePlanner } from "@/components/pricing/price-planner";
import { WebsiteDetailsSection } from "@/components/pricing/website-details-section";
import { pricingPage } from "@/lib/content/marketing-pages";
import { packageSavingsNote, priceQuestions } from "@/lib/content/pricing";
import { isPricingPublished } from "@/lib/pricing/is-pricing-published";
import { routes } from "@/lib/routes";
import { publicPageMetadata } from "@/lib/seo/page-metadata";

export const metadata = publicPageMetadata(pricingPage);

// Old links and search results still lead here while the prices are hidden.
const PricingPage = async () => {
  if (!(await isPricingPublished())) redirect(routes.services);

  return (
    <>
      <Container className="flex flex-col gap-9 pt-12 pb-14 lg:pt-20 lg:pb-20">
        <div className="flex max-w-[700px] flex-col gap-4">
          <h1 className="font-heading text-[clamp(42px,8vw,72px)] leading-[1.04] font-bold tracking-[-0.02em] text-balance">
            {pricingPage.heading}
          </h1>
          <p className="text-lg text-muted-foreground sm:text-xl">
            {pricingPage.description}
          </p>
        </div>
        <CompletePackageCard headingLevel="h2" />
        <p className="text-muted-foreground">{packageSavingsNote}</p>
        <ExtraCostNotes />
      </Container>
      <Section
        id="calculator"
        tone="card"
        containerClassName="flex flex-col gap-10"
      >
        <div className="flex flex-col gap-3">
          <SectionHeading sectionId="calculator">
            Pick a starting point
          </SectionHeading>
          <p className="text-lg text-muted-foreground sm:text-[19px]">
            Start with one part or take the whole package. You can change your
            mind at any time.
          </p>
        </div>
        <PricePlanner cardClassName="bg-background" />
      </Section>
      <WebsiteDetailsSection />
      <MonthlyCostsSection />
      <ComparisonSection />
      <QuestionsSection heading="About the prices" questions={priceQuestions} />
      <FinalCtaSection
        heading="Want the exact number?"
        description="Tell us what you do and what you already have online. We will send one written price."
      />
    </>
  );
};

export default PricingPage;
