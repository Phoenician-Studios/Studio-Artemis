"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useRef, useState, type FormEvent } from "react";
import { useForm } from "react-hook-form";
import { FormFooter } from "@/components/admin/form-footer";
import { useSaveAction } from "@/components/admin/use-save-action";
import { FormTextField } from "@/components/shared/form-text-field";
import { FieldGroup } from "@/components/ui/field";
import type { ActionResult } from "@/lib/types/action-result";
import {
  accountEmailSchema,
  type AccountEmail,
  type AccountEmailInput,
} from "@/lib/validation/admin";

export type GrantAdmin = (
  form: AccountEmailInput,
) => Promise<ActionResult<{ email: string }>>;

type GrantAdminFormProps = { onGrant: GrantAdmin };

const grantedMessage = (email: string) =>
  `${email} is now an admin. They were signed out and get admin access the next time they sign in.`;

export const GrantAdminForm = ({ onGrant }: GrantAdminFormProps) => {
  const [grantedEmail, setGrantedEmail] = useState<string>();
  // The parsed email from the last submit, shown once the grant succeeds.
  const submittedEmail = useRef<string>(undefined);
  const form = useForm<AccountEmailInput, unknown, AccountEmail>({
    resolver: zodResolver(accountEmailSchema),
    defaultValues: { email: "" },
  });
  const { isPending, formError, save } = useSaveAction(onGrant, () => {
    setGrantedEmail(submittedEmail.current);
    form.reset();
  });

  // The server parses the raw input with the same schema.
  const submit = (event: FormEvent<HTMLFormElement>) => {
    setGrantedEmail(undefined);
    return form.handleSubmit(({ email }) => {
      submittedEmail.current = email;
      save(form.getValues());
    })(event);
  };

  return (
    <form noValidate onSubmit={submit} className="max-w-md">
      <FieldGroup>
        <FormTextField
          control={form.control}
          name="email"
          label="Email"
          type="email"
          hint="They need an account first. Granting signs them out, so they get admin access when they sign in again."
        />
        <FormFooter
          formError={formError}
          isPending={isPending}
          submitLabel="Make admin"
          pendingLabel="Making admin…"
        />
        {grantedEmail && (
          <p role="status" className="text-sm text-muted-foreground">
            {grantedMessage(grantedEmail)}
          </p>
        )}
      </FieldGroup>
    </form>
  );
};
