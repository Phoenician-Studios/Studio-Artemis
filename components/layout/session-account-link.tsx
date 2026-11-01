import { AccountNavLink } from "@/components/layout/account-nav-link";
import { hasSessionCookie } from "@/lib/auth/current-user";

// Only a hint for which link to show: the portal verifies the session itself.
export const SessionAccountLink = async () => (
  <AccountNavLink isSignedIn={await hasSessionCookie()} />
);
