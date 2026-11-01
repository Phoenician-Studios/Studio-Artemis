import { SignOutButton } from "@/components/portal/sign-out-button";

type PortalAccountProps = {
  email: string | null;
};

export const PortalAccount = ({ email }: PortalAccountProps) => (
  <div className="flex items-center gap-4">
    {email && (
      <span className="hidden truncate text-sm text-muted-foreground sm:block">
        {email}
      </span>
    )}
    <SignOutButton />
  </div>
);
