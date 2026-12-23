import type { Metadata } from "next";
import { ClientsSection } from "@/components/marketing/clients-section";
import { FinalCtaSection } from "@/components/marketing/final-cta-section";
import { HeroSection } from "@/components/marketing/hero-section";
import { IndustryStrip } from "@/components/marketing/industry-strip";
import { ProcessSection } from "@/components/marketing/process-section";
import { QuestionsSection } from "@/components/marketing/questions-section";
import { ReceptionistSection } from "@/components/marketing/receptionist-section";
import { ServicesSection } from "@/components/marketing/services-section";
import { HomePricingSection } from "@/components/pricing/home-pricing-section";
import { questions } from "@/lib/content/questions";
import { isPricingPublished } from "@/lib/pricing/is-pricing-published";
import { routes } from "@/lib/routes";

// Title, description and Open Graph come from the root layout.
export const metadata = {
  alternates: { canonical: routes.home },
} satisfies Metadata;

const HomePage = async () => {
  const showPricing = await isPricingPublished();

  return (
    <>
      <HeroSection showPricing={showPricing} />
      <IndustryStrip />
      <ServicesSection />
      <ReceptionistSection />
      <ClientsSection />
      <ProcessSection />
      {showPricing && <HomePricingSection />}
      <QuestionsSection heading="Fair questions" questions={questions} />
      <FinalCtaSection />
    </>
  );
};

export default HomePage;
