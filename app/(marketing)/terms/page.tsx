import { LegalPage } from "@/components/legal/legal-page";
import { legalPageMetadata } from "@/lib/content/legal/legal-page-metadata";
import { termsOfService } from "@/lib/content/legal/terms-of-service";

export const metadata = legalPageMetadata(termsOfService);

const TermsPage = () => <LegalPage content={termsOfService} />;

export default TermsPage;
