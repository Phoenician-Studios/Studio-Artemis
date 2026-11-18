import { PortalPage } from "@/components/portal/portal-page";
import { DemoHub } from "@/components/receptionist/demo-hub";
import { NoDemoAccess } from "@/components/receptionist/no-demo-access";
import { requireUser } from "@/lib/auth/current-user";
import { routes } from "@/lib/routes";
import { privatePageMetadata } from "@/lib/seo/page-metadata";
import { getDemoAccessService } from "@/lib/services/demo-access-service";
import { getAvailableDemoPhoneNumber } from "@/lib/services/demo-phone-service";
import { isReceptionistDemoAvailable } from "@/lib/services/receptionist-service";

export const metadata = privatePageMetadata("Demos");

const PortalDemosPage = async () => {
  const user = await requireUser(routes.portalDemos);
  const grant = await getDemoAccessService().resolveGrantForUser(user.uid);

  return (
    <PortalPage
      title="Demos"
      description="The AI receptionist demos unlocked on your account."
    >
      {grant ? (
        <DemoHub
          grant={grant}
          chatAvailable={isReceptionistDemoAvailable()}
          phoneNumber={getAvailableDemoPhoneNumber()}
        />
      ) : (
        <NoDemoAccess />
      )}
    </PortalPage>
  );
};

export default PortalDemosPage;
