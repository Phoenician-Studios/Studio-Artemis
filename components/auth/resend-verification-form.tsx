"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useForm } from "react-hook-form";
import { AuthFormField } from "@/components/auth/auth-form-field";
import { FormMessages } from "@/components/auth/form-messages";
import { useEmailSendAction } from "@/components/auth/use-email-send-action";
import { PendingLabel } from "@/components/shared/pending-label";
import { Button } from "@/components/ui/button";
import { FieldGroup } from "@/components/ui/field";
import { sendVerificationEmail } from "@/lib/auth/verification-email";
import {
  verificationResendSchema,
  type VerificationResendInput,
} from "@/lib/validation/auth";

type ResendVerificationFormProps = {
  email: string;
};

export const ResendVerificationForm = ({
  email,
}: ResendVerificationFormProps) => {
  const { send, isPending, isSent, error } = useEmailSendAction(
    ({ password }: VerificationResendInput) =>
      sendVerificationEmail({ email, password }),
  );
  const form = useForm<VerificationResendInput>({
    resolver: zodResolver(verificationResendSchema),
    defaultValues: { password: "" },
  });

  return (
    <div className="flex flex-col">
      <FormMessages
        error={error}
        notice={isSent ? `We've sent a new link to ${email}.` : undefined}
      />
      <form noValidate onSubmit={form.handleSubmit(send)}>
        <FieldGroup>
          <AuthFormField
            control={form.control}
            name="password"
            label="Password"
            description="Enter it to get a new link."
            type="password"
            autoComplete="current-password"
          />
          <Button
            type="submit"
            variant="outline"
            disabled={isPending}
            aria-busy={isPending}
          >
            <PendingLabel isPending={isPending} pendingText="Sending…">
              Send a new link
            </PendingLabel>
          </Button>
        </FieldGroup>
      </form>
    </div>
  );
};
