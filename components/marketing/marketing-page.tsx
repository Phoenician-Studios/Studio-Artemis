import type { ReactNode } from "react";
import { Container } from "@/components/layout/container";
import { FinalCtaSection } from "@/components/marketing/final-cta-section";
import { PageIntro } from "@/components/marketing/page-intro";
import type { MarketingPageContent } from "@/lib/content/marketing-pages";

type MarketingPageProps = {
  content: MarketingPageContent;
  children: ReactNode;
};

/** A nav-tab page: an intro, the home sections it expands on, and the closing call to action. */
export const MarketingPage = ({ content, children }: MarketingPageProps) => (
  <>
    <Container className="pt-6 pb-14 sm:pt-12 sm:pb-16">
      <PageIntro
        eyebrow={content.eyebrow}
        heading={content.heading}
        description={content.description}
      />
    </Container>
    {children}
    <FinalCtaSection />
  </>
);
