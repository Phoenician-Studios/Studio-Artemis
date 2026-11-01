import { Suspense } from "react";
import { PortalAccount } from "@/components/portal/portal-account";
import { PortalShell } from "@/components/portal/portal-shell";
import { getCurrentUser } from "@/lib/auth/current-user";

// Session reads stay inside Suspense so the shell streams immediately.
const CurrentAccount = async () => {
  const user = await getCurrentUser();
  return user ? <PortalAccount email={user.email} /> : null;
};

const PortalLayout = ({ children }: LayoutProps<"/portal">) => (
  <PortalShell
    account={
      <Suspense>
        <CurrentAccount />
      </Suspense>
    }
  >
    {children}
  </PortalShell>
);

export default PortalLayout;
