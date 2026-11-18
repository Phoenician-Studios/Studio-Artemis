import type { Metadata } from "next";
import { connection } from "next/server";
import { Container } from "@/components/layout/container";
import { PageIntro } from "@/components/marketing/page-intro";
import { DemoHub } from "@/components/receptionist/demo-hub";
import { DemoLinkUnavailable } from "@/components/receptionist/no-demo-access";
import { demoHub } from "@/lib/content/demo-access";
import { privatePageMetadata } from "@/lib/seo/page-metadata";
import { getDemoAccessService } from "@/lib/services/demo-access-service";
import { getAvailableDemoPhoneNumber } from "@/lib/services/demo-phone-service";
import { isReceptionistDemoAvailable } from "@/lib/services/receptionist-service";

// The token in the path is the visitor's only credential, so it must not
// travel to other sites in the Referer header.
export const metadata = {
  ...privatePageMetadata("Your demo"),
  referrer: "no-referrer",
} satisfies Metadata;

const DemoLinkPage = async ({ params }: PageProps<"/demo/[token]">) => {
  const { token } = await params;
  // Whether the grant has expired depends on the clock at request time.
  await connection();
  const grant = await getDemoAccessService().resolveGrantByToken(token);

  return (
    <Container className="flex flex-col gap-10 py-16 sm:py-24">
      <PageIntro
        eyebrow="Private demo"
        heading={demoHub.title}
        description={demoHub.description}
      />
      {grant ? (
        <DemoHub
          grant={grant}
          chatAvailable={isReceptionistDemoAvailable()}
          phoneNumber={getAvailableDemoPhoneNumber()}
          token={token}
        />
      ) : (
        <DemoLinkUnavailable />
      )}
    </Container>
  );
};

export default DemoLinkPage;
