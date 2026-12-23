import { IntakeWizard } from "@/components/intake/intake-wizard";
import { Container } from "@/components/layout/container";
import { clientEnv } from "@/lib/env";
import { routes } from "@/lib/routes";
import { publicPageMetadata } from "@/lib/seo/page-metadata";
import { submitProjectRequest } from "./actions";

export const metadata = publicPageMetadata({
  title: "Get a free quote",
  description:
    "Tell Studio Artemis what your business needs. Three quick steps, and we reply within one business day.",
  path: routes.startProject,
});

const StartProjectPage = () => (
  <Container className="max-w-[808px] pt-6 pb-16 sm:pt-12 sm:pb-24">
    <IntakeWizard
      submit={submitProjectRequest}
      bookingUrl={clientEnv.NEXT_PUBLIC_BOOKING_URL}
    />
  </Container>
);

export default StartProjectPage;
