import { AiAssistantSection } from "@/components/marketing/ai-assistant-section";
import { MarketingPage } from "@/components/marketing/marketing-page";
import { ReceptionistDemoSection } from "@/components/receptionist/receptionist-demo-section";
import { aiAssistantsPage } from "@/lib/content/marketing-pages";
import { publicPageMetadata } from "@/lib/seo/page-metadata";

export const metadata = publicPageMetadata(aiAssistantsPage);

const AiAssistantsPage = () => (
  <MarketingPage content={aiAssistantsPage}>
    <AiAssistantSection />
    <ReceptionistDemoSection />
  </MarketingPage>
);

export default AiAssistantsPage;
