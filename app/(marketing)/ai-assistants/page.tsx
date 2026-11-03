import { AiAssistantSection } from "@/components/marketing/ai-assistant-section";
import { MarketingPage } from "@/components/marketing/marketing-page";
import { aiAssistantsPage } from "@/lib/content/marketing-pages";
import { publicPageMetadata } from "@/lib/seo/page-metadata";

export const metadata = publicPageMetadata(aiAssistantsPage);

const AiAssistantsPage = () => (
  <MarketingPage content={aiAssistantsPage}>
    <AiAssistantSection />
  </MarketingPage>
);

export default AiAssistantsPage;
