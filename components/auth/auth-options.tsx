import type { ReactNode } from "react";
import { FormAlert } from "@/components/auth/form-alert";
import { PendingLabel } from "@/components/shared/pending-label";
import type { AuthMethod } from "@/components/auth/use-auth-action";
import { Button } from "@/components/ui/button";
import { FieldSeparator } from "@/components/ui/field";

type AuthOptionsProps = {
  formError?: string;
  pendingMethod?: AuthMethod;
  onGoogleSignIn: () => void;
  /** The email and password form. */
  children: ReactNode;
};

/** Google sign-in, an "or" divider and the email form, with one error slot. */
export const AuthOptions = ({
  formError,
  pendingMethod,
  onGoogleSignIn,
  children,
}: AuthOptionsProps) => (
  <div className="flex flex-col gap-6">
    {formError && <FormAlert>{formError}</FormAlert>}
    <Button
      type="button"
      variant="outline"
      disabled={pendingMethod !== undefined}
      aria-busy={pendingMethod === "google"}
      onClick={onGoogleSignIn}
    >
      <PendingLabel
        isPending={pendingMethod === "google"}
        pendingText="Connecting to Google…"
      >
        Continue with Google
      </PendingLabel>
    </Button>
    <FieldSeparator className="*:data-[slot=field-separator-content]:bg-card">
      or
    </FieldSeparator>
    {children}
  </div>
);
