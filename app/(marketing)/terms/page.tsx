import { LegalPage } from "@/components/legal/legal-page";
import { termsOfService } from "@/lib/content/legal/terms-of-service";
import { publicPageMetadata } from "@/lib/seo/page-metadata";

export const metadata = publicPageMetadata(termsOfService);

const TermsPage = () => <LegalPage content={termsOfService} />;

export default TermsPage;
