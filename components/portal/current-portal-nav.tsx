import { PortalNav } from "@/components/portal/portal-nav";
import { getCurrentUser } from "@/lib/auth/current-user";
import { routes } from "@/lib/routes";
import { getClientPortalService } from "@/lib/services/client-portal-service";

// The badge is a hint, so a failed count leaves it off rather than breaking
// every portal page.
const countDuePayments = async (uid: string): Promise<number> => {
  try {
    return await getClientPortalService().countDuePaymentRequests(uid);
  } catch (error) {
    console.error("Counting due payment requests failed", error);
    return 0;
  }
};

// Display only: every protected page verifies the session itself. Layouts
// don't re-run on client navigation, so the count refreshes on the next full
// load, such as the return from Checkout.
export const CurrentPortalNav = async () => {
  const user = await getCurrentUser();
  const duePayments = user ? await countDuePayments(user.uid) : 0;
  return <PortalNav counts={{ [routes.portalPayments]: duePayments }} />;
};
