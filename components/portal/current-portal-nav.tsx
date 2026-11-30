import { PortalNav } from "@/components/portal/portal-nav";
import { getCurrentUser } from "@/lib/auth/current-user";
import { routes } from "@/lib/routes";
import { getClientPortalService } from "@/lib/services/client-portal-service";

// The badges are hints, so a failed count leaves its badge off rather than
// breaking every portal page.
const countOrZero = async (
  count: () => Promise<number>,
  what: string,
): Promise<number> => {
  try {
    return await count();
  } catch (error) {
    console.error(`Counting ${what} failed`, error);
    return 0;
  }
};

// Payments shows the one-time requests due; Billing, where plans live, the
// monthly plans waiting to start.
const countPendingRequests = (uid: string) => {
  const portal = getClientPortalService();
  return Promise.all([
    countOrZero(
      () => portal.countDuePaymentRequests(uid),
      "due payment requests",
    ),
    countOrZero(
      () => portal.countDueSubscriptionRequests(uid),
      "due subscription requests",
    ),
  ]);
};

// Display only: every protected page verifies the session itself. Layouts
// don't re-run on client navigation, so the count refreshes on the next full
// load, such as the return from Checkout.
export const CurrentPortalNav = async () => {
  const user = await getCurrentUser();
  const [duePayments, duePlans] = user
    ? await countPendingRequests(user.uid)
    : [0, 0];
  return (
    <PortalNav
      counts={{
        [routes.portalPayments]: duePayments,
        [routes.portalBilling]: duePlans,
      }}
    />
  );
};
