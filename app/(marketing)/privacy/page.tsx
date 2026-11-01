import { LegalPage } from "@/components/legal/legal-page";
import { legalPageMetadata } from "@/lib/content/legal/legal-page-metadata";
import { privacyPolicy } from "@/lib/content/legal/privacy-policy";

export const metadata = legalPageMetadata(privacyPolicy);

const PrivacyPage = () => <LegalPage content={privacyPolicy} />;

export default PrivacyPage;
