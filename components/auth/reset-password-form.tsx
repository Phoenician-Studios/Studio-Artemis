"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useState, useTransition } from "react";
import { useForm } from "react-hook-form";
import { CheckCircleIcon } from "@heroicons/react/24/outline";
import { AuthFormField } from "@/components/auth/auth-form-field";
import { FormAlert } from "@/components/auth/form-alert";
import { PendingLabel } from "@/components/shared/pending-label";
import { Button } from "@/components/ui/button";
import { FieldGroup } from "@/components/ui/field";
import { authErrorMessage } from "@/lib/auth/auth-error-message";
import { requestPasswordReset } from "@/lib/auth/password-reset";
import {
  passwordResetSchema,
  type PasswordResetInput,
} from "@/lib/validation/auth";

// Worded the same whether or not the account exists, so the page can't be
// used to find out who has one.
const sentMessage =
  "If an account exists for that email, we've emailed a link to reset your password.";

const usePasswordReset = () => {
  const [isPending, startTransition] = useTransition();
  const [isSent, setIsSent] = useState(false);
  const [error, setError] = useState<string>();

  const send = (input: PasswordResetInput) => {
    setError(undefined);
    setIsSent(false);
    startTransition(async () => {
      try {
        await requestPasswordReset(input);
        setIsSent(true);
      } catch (resetError) {
        setError(authErrorMessage(resetError));
      }
    });
  };

  return { send, isPending, isSent, error };
};

export const ResetPasswordForm = () => {
  const { send, isPending, isSent, error } = usePasswordReset();
  const form = useForm<PasswordResetInput>({
    resolver: zodResolver(passwordResetSchema),
    defaultValues: { email: "" },
  });

  return (
    <div className="flex flex-col">
      <div className="not-empty:mb-6">
        {error && <FormAlert>{error}</FormAlert>}
      </div>
      {/* Rendered while empty too: a live region has to exist before its
          message arrives for screen readers to announce it. */}
      <div role="status" className="not-empty:mb-6">
        {isSent && (
          <p className="flex items-start gap-2 rounded-xl border border-primary/40 bg-primary/10 px-4 py-3 text-sm text-foreground">
            <CheckCircleIcon className="mt-px size-5 shrink-0 text-primary" />
            {sentMessage}
          </p>
        )}
      </div>
      <form noValidate onSubmit={form.handleSubmit(send)}>
        <FieldGroup>
          <AuthFormField
            control={form.control}
            name="email"
            label="Email"
            type="email"
            autoComplete="email"
          />
          <Button type="submit" disabled={isPending} aria-busy={isPending}>
            <PendingLabel isPending={isPending} pendingText="Sending…">
              Send reset link
            </PendingLabel>
          </Button>
        </FieldGroup>
      </form>
    </div>
  );
};
