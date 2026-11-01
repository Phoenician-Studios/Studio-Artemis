import { CreditCardIcon } from "@heroicons/react/24/outline";
import type { Metadata } from "next";
import { EmptyState } from "@/components/portal/empty-state";
import { PortalPage } from "@/components/portal/portal-page";
import { requireUser } from "@/lib/auth/current-user";
import { routes } from "@/lib/routes";

export const metadata: Metadata = { title: "Billing" };

const PortalBillingPage = async () => {
  await requireUser(routes.portalBilling);

  return (
    <PortalPage title="Billing" description="Payments and your monthly plan.">
      <EmptyState
        icon={CreditCardIcon}
        title="No payments yet"
        description="Deposits, invoices and your plan will be listed here."
      />
    </PortalPage>
  );
};

export default PortalBillingPage;
