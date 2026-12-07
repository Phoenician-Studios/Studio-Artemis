"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useForm } from "react-hook-form";
import { AuthFormField } from "@/components/auth/auth-form-field";
import { FormMessages } from "@/components/auth/form-messages";
import { useEmailSendAction } from "@/components/auth/use-email-send-action";
import { PendingLabel } from "@/components/shared/pending-label";
import { Button } from "@/components/ui/button";
import { FieldGroup } from "@/components/ui/field";
import { requestPasswordReset } from "@/lib/auth/password-reset";
import {
  passwordResetSchema,
  type PasswordResetInput,
} from "@/lib/validation/auth";

// Worded the same whether or not the account exists, so the page can't be
// used to find out who has one.
const sentMessage =
  "If an account exists for that email, we've emailed a link to reset your password.";

export const ResetPasswordForm = () => {
  const { send, isPending, isSent, error } =
    useEmailSendAction(requestPasswordReset);
  const form = useForm<PasswordResetInput>({
    resolver: zodResolver(passwordResetSchema),
    defaultValues: { email: "" },
  });

  return (
    <div className="flex flex-col">
      <FormMessages error={error} notice={isSent ? sentMessage : undefined} />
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
