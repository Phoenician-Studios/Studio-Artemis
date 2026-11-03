import type { Metadata } from "next";
import { AiAssistantSection } from "@/components/marketing/ai-assistant-section";
import { FinalCtaSection } from "@/components/marketing/final-cta-section";
import { HelpSection } from "@/components/marketing/help-section";
import { HeroSection } from "@/components/marketing/hero-section";
import { IndustriesSection } from "@/components/marketing/industries-section";
import { PricingSection } from "@/components/marketing/pricing-section";
import { ProcessSection } from "@/components/marketing/process-section";
import { ServicesSection } from "@/components/marketing/services-section";
import { WorkSection } from "@/components/marketing/work-section";
import { routes } from "@/lib/routes";

// Title, description and Open Graph come from the root layout.
export const metadata = {
  alternates: { canonical: routes.home },
} satisfies Metadata;

const HomePage = () => (
  <>
    <HeroSection />
    <ServicesSection />
    <ProcessSection />
    <HelpSection />
    <WorkSection />
    <IndustriesSection />
    <AiAssistantSection />
    <PricingSection />
    <FinalCtaSection />
  </>
);

export default HomePage;
