import { Suspense } from "react";
import {
  AccountSummary,
  AccountSummarySkeleton,
} from "@/components/app-shell/account-summary";
import type { AppArea } from "@/components/app-shell/area-switch-link";
import { getCurrentUser } from "@/lib/auth/current-user";
import type { SessionUser } from "@/lib/services/auth-service";

type CurrentAccountProps = {
  // The shell this sits in, so admins get a link to the other one.
  area: AppArea;
};

// Only admins can reach the admin area, so only they get a way across.
const otherAreaFor = (
  area: AppArea,
  user: SessionUser,
): AppArea | undefined => {
  if (area === "admin") return "portal";
  return user.isAdmin ? "admin" : undefined;
};

// Display only: every protected page verifies the session itself.
const SessionAccount = async ({ area }: CurrentAccountProps) => {
  const user = await getCurrentUser();
  return user ? (
    <AccountSummary
      email={user.email}
      name={user.name}
      switchTo={otherAreaFor(area, user)}
    />
  ) : null;
};

// The session read stays inside Suspense so the shell streams immediately.
export const CurrentAccount = ({ area }: CurrentAccountProps) => (
  <Suspense fallback={<AccountSummarySkeleton />}>
    <SessionAccount area={area} />
  </Suspense>
);
