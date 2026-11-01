import { LegalPage } from "@/components/legal/legal-page";
import { privacyPolicy } from "@/lib/content/legal/privacy-policy";
import { publicPageMetadata } from "@/lib/seo/page-metadata";

export const metadata = publicPageMetadata(privacyPolicy);

const PrivacyPage = () => <LegalPage content={privacyPolicy} />;

export default PrivacyPage;
