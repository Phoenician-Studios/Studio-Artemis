import type { Metadata } from "next";
import { IntakeWizard } from "@/components/intake/intake-wizard";
import { Container } from "@/components/layout/container";
import { clientEnv } from "@/lib/env";
import { submitProjectRequest } from "./actions";

export const metadata = {
  title: "Start a project",
  description:
    "Tell Studio Artemis what you want to build. Three quick steps, and we reply within one business day.",
} satisfies Metadata;

const StartProjectPage = () => (
  <Container className="max-w-[808px] pt-12 pb-24">
    <IntakeWizard
      submit={submitProjectRequest}
      bookingUrl={clientEnv.NEXT_PUBLIC_BOOKING_URL}
    />
  </Container>
);

export default StartProjectPage;
