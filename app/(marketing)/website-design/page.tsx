import { Container } from "@/components/layout/container";
import { CaseStudyCard } from "@/components/marketing/case-study-card";
import { ContactActions } from "@/components/marketing/contact-actions";
import { FinalCtaSection } from "@/components/marketing/final-cta-section";
import { IndustryStrip } from "@/components/marketing/industry-strip";
import { PageIntro } from "@/components/marketing/page-intro";
import { ProcessSection } from "@/components/marketing/process-section";
import { QuestionsSection } from "@/components/marketing/questions-section";
import { Section, SectionHeading } from "@/components/marketing/section";
import { WebsiteDetailsSection } from "@/components/pricing/website-details-section";
import { WebsiteOfferCard } from "@/components/pricing/website-offer-card";
import { homeServices } from "@/lib/content/industries";
import { websiteDesignPage } from "@/lib/content/marketing-pages";
import { websiteDesignQuestions } from "@/lib/content/website-design";
import { balmaMotors, southeasternElectrical } from "@/lib/content/work";
import { isPricingPublished } from "@/lib/pricing/is-pricing-published";
import { publicPageMetadata } from "@/lib/seo/page-metadata";

export const metadata = publicPageMetadata(websiteDesignPage);

const localWork = [balmaMotors, southeasternElectrical];

const WebsiteDesignPage = async () => {
  const showPrices = await isPricingPublished();

  return (
    <>
      <Container className="grid items-center gap-10 pt-6 pb-14 sm:pt-12 sm:pb-18 lg:grid-cols-[1.4fr_1fr] lg:gap-18">
        <div className="flex flex-col gap-8">
          <PageIntro {...websiteDesignPage} />
          <ContactActions />
        </div>
        <WebsiteOfferCard showPrices={showPrices} />
      </Container>
      <IndustryStrip label="Who it is for" items={homeServices} />
      <Section id="work" containerClassName="flex flex-col gap-8 lg:gap-10">
        <div className="flex flex-col gap-4">
          <SectionHeading sectionId="work">
            Real businesses, live websites
          </SectionHeading>
          <p className="text-lg text-muted-foreground sm:text-[19px]">
            Two sites we built for local businesses. Tap either one to visit.
          </p>
        </div>
        <div className="grid gap-6 md:grid-cols-2">
          {localWork.map((caseStudy) => (
            <CaseStudyCard key={caseStudy.title} caseStudy={caseStudy} />
          ))}
        </div>
      </Section>
      <ProcessSection />
      <WebsiteDetailsSection showPrices={showPrices} />
      <QuestionsSection
        heading="Common questions"
        questions={websiteDesignQuestions(showPrices)}
      />
      <FinalCtaSection
        heading="Tell us about your business."
        description="What you do, which towns you serve, and what you already have online. We will tell you what a website would do for you, and what it would cost."
      />
    </>
  );
};

export default WebsiteDesignPage;
