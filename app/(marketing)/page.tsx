import { AiAssistantSection } from "@/components/marketing/ai-assistant-section";
import { FinalCtaSection } from "@/components/marketing/final-cta-section";
import { HeroSection } from "@/components/marketing/hero-section";
import { PricingSection } from "@/components/marketing/pricing-section";
import { ServicesSection } from "@/components/marketing/services-section";
import { WorkSection } from "@/components/marketing/work-section";

const HomePage = () => (
  <>
    <HeroSection />
    <ServicesSection />
    <WorkSection />
    <AiAssistantSection />
    <PricingSection />
    <FinalCtaSection />
  </>
);

export default HomePage;
