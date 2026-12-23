import type { Metadata } from "next";
import { ClientsSection } from "@/components/marketing/clients-section";
import { FinalCtaSection } from "@/components/marketing/final-cta-section";
import { HeroSection } from "@/components/marketing/hero-section";
import { IndustryStrip } from "@/components/marketing/industry-strip";
import { ProcessSection } from "@/components/marketing/process-section";
import { QuestionsSection } from "@/components/marketing/questions-section";
import { QuoteSection } from "@/components/marketing/quote-section";
import { ReceptionistSection } from "@/components/marketing/receptionist-section";
import { ServicesSection } from "@/components/marketing/services-section";
import { routes } from "@/lib/routes";

// Title, description and Open Graph come from the root layout.
export const metadata = {
  alternates: { canonical: routes.home },
} satisfies Metadata;

const HomePage = () => (
  <>
    <HeroSection />
    <IndustryStrip />
    <ServicesSection />
    <ReceptionistSection />
    <ClientsSection />
    <ProcessSection />
    <QuoteSection />
    <QuestionsSection />
    <FinalCtaSection />
  </>
);

export default HomePage;
