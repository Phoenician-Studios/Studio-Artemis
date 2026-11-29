import {
  AreaSwitchLink,
  type AppArea,
} from "@/components/app-shell/area-switch-link";
import { SignOutButton } from "@/components/auth/sign-out-button";

type AccountSummaryProps = {
  email: string | null;
  name?: string | null;
  // The other area an admin can switch to; clients have none.
  switchTo?: AppArea;
};

const initialOf = (text: string) => text.charAt(0).toUpperCase();

export const AccountSummary = ({
  email,
  name,
  switchTo,
}: AccountSummaryProps) => {
  const displayName = name || email;
  return (
    <div className="flex flex-col gap-4">
      {displayName && (
        <div className="flex min-w-0 items-center gap-3">
          <span
            aria-hidden="true"
            className="flex size-9 shrink-0 items-center justify-center rounded-full bg-primary/15 font-heading text-sm font-bold text-primary"
          >
            {initialOf(displayName)}
          </span>
          <div className="flex min-w-0 flex-col">
            {name && (
              <span className="truncate text-sm font-medium">{name}</span>
            )}
            {email && (
              <span className="truncate text-[13px] text-muted-foreground">
                {email}
              </span>
            )}
          </div>
        </div>
      )}
      {switchTo && <AreaSwitchLink to={switchTo} />}
      <SignOutButton />
    </div>
  );
};

/** Holds the account's space while the session is read. */
export const AccountSummarySkeleton = () => (
  <div aria-hidden="true" className="flex animate-pulse flex-col gap-4">
    <div className="flex items-center gap-3">
      <div className="size-9 rounded-full bg-secondary" />
      <div className="h-4 w-32 rounded-full bg-secondary" />
    </div>
    <div className="h-9 rounded-full bg-secondary" />
  </div>
);
