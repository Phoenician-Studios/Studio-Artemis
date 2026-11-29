import { Suspense } from "react";
import {
  AccountSummary,
  AccountSummarySkeleton,
} from "@/components/app-shell/account-summary";
import { getCurrentUser } from "@/lib/auth/current-user";

// Display only: every protected page verifies the session itself.
const SessionAccount = async () => {
  const user = await getCurrentUser();
  return user ? (
    <AccountSummary
      email={user.email}
      name={user.name}
      isAdmin={user.isAdmin}
    />
  ) : null;
};

// The session read stays inside Suspense so the shell streams immediately.
export const CurrentAccount = () => (
  <Suspense fallback={<AccountSummarySkeleton />}>
    <SessionAccount />
  </Suspense>
);
