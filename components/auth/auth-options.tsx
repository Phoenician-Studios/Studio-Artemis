import type { ReactNode } from "react";
import { ExclamationCircleIcon } from "@heroicons/react/24/outline";
import { PendingLabel } from "@/components/auth/pending-label";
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
    {formError && (
      <p
        role="alert"
        className="flex items-start gap-2 rounded-xl border border-destructive/40 bg-destructive/10 px-4 py-3 text-sm text-destructive"
      >
        <ExclamationCircleIcon className="mt-px size-5 shrink-0" />
        {formError}
      </p>
    )}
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
