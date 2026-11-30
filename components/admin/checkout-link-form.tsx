"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useState, useTransition, type FormEvent } from "react";
import { useForm } from "react-hook-form";
import { AdminTextField } from "@/components/admin/admin-text-field";
import { useMountedRef } from "@/components/admin/use-mounted-ref";
import { Button } from "@/components/ui/button";
import { FieldGroup } from "@/components/ui/field";
import type { ActionResult } from "@/lib/types/action-result";
import type {
  CheckoutLinkSchema,
  PaymentLink,
  PaymentLinkInput,
} from "@/lib/validation/billing";

// The labels and starting values that make the form a deposit request or a
// monthly plan; the fields are the same.
export type CheckoutLinkFormCopy = {
  schema: CheckoutLinkSchema;
  defaultValues: PaymentLinkInput;
  amountLabel: string;
  amountHint?: string;
  descriptionLabel: string;
  descriptionHint: string;
  // What the submit button says; a link unless the form makes something else.
  submitLabel?: { idle: string; pending: string };
};

const createLinkLabel = { idle: "Create link", pending: "Creating link…" };

type CheckoutLinkFormProps = {
  copy: CheckoutLinkFormCopy;
  onCreate: (form: PaymentLinkInput) => Promise<ActionResult<{ url: string }>>;
  onCreated: (url: string) => void;
};

export const CheckoutLinkForm = ({
  copy,
  onCreate,
  onCreated,
}: CheckoutLinkFormProps) => {
  const [isPending, startTransition] = useTransition();
  const [formError, setFormError] = useState<string>();
  const isMounted = useMountedRef();
  const submitLabel = copy.submitLabel ?? createLinkLabel;
  const form = useForm<PaymentLinkInput, unknown, PaymentLink>({
    resolver: zodResolver(copy.schema),
    defaultValues: copy.defaultValues,
  });

  // The server parses the raw input with the same schema, so it gets the
  // values as typed rather than the client's parsed cents.
  const createLink = () => {
    setFormError(undefined);
    startTransition(async () => {
      const result = await onCreate(form.getValues());
      if (!isMounted.current) return;
      if (result.status === "error") {
        setFormError(result.message);
        return;
      }
      onCreated(result.url);
    });
  };

  const submit = (event: FormEvent<HTMLFormElement>) =>
    form.handleSubmit(createLink)(event);

  return (
    <form noValidate onSubmit={submit}>
      <FieldGroup>
        <AdminTextField
          control={form.control}
          name="amount"
          label={copy.amountLabel}
          hint={copy.amountHint}
          inputMode="decimal"
          placeholder="2,375.00"
        />
        <AdminTextField
          control={form.control}
          name="description"
          label={copy.descriptionLabel}
          hint={copy.descriptionHint}
        />
        {formError && (
          <p role="alert" className="text-sm text-destructive">
            {formError}
          </p>
        )}
        <Button type="submit" disabled={isPending}>
          {isPending ? submitLabel.pending : submitLabel.idle}
        </Button>
      </FieldGroup>
    </form>
  );
};
