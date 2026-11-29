"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import {
  useEffect,
  useRef,
  useState,
  useTransition,
  type ComponentProps,
  type FormEvent,
} from "react";
import {
  Controller,
  useForm,
  type Control,
  type FieldPath,
} from "react-hook-form";
import { Button } from "@/components/ui/button";
import {
  Field,
  FieldDescription,
  FieldError,
  FieldGroup,
  FieldLabel,
} from "@/components/ui/field";
import { Input } from "@/components/ui/input";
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
};

type CheckoutLinkFormProps = {
  copy: CheckoutLinkFormCopy;
  onCreate: (form: PaymentLinkInput) => Promise<ActionResult<{ url: string }>>;
  onCreated: (url: string) => void;
};

type CheckoutLinkFieldProps = Pick<
  ComponentProps<"input">,
  "inputMode" | "placeholder"
> & {
  control: Control<PaymentLinkInput, unknown, PaymentLink>;
  name: FieldPath<PaymentLinkInput>;
  label: string;
  hint?: string;
};

const CheckoutLinkField = ({
  control,
  name,
  label,
  hint,
  ...inputProps
}: CheckoutLinkFieldProps) => (
  <Controller
    control={control}
    name={name}
    render={({ field, fieldState }) => {
      const errorId = `${field.name}-error`;
      return (
        <Field data-invalid={fieldState.invalid}>
          <FieldLabel htmlFor={field.name}>{label}</FieldLabel>
          <Input
            {...field}
            {...inputProps}
            id={field.name}
            autoComplete="off"
            aria-invalid={fieldState.invalid}
            aria-describedby={fieldState.error ? errorId : undefined}
          />
          {hint && <FieldDescription>{hint}</FieldDescription>}
          <FieldError id={errorId} errors={[fieldState.error]} />
        </Field>
      );
    }}
  />
);

export const CheckoutLinkForm = ({
  copy,
  onCreate,
  onCreated,
}: CheckoutLinkFormProps) => {
  const [isPending, startTransition] = useTransition();
  const [formError, setFormError] = useState<string>();
  // The dialog unmounts the form when it closes; a link that finishes after
  // that belongs to a dismissed request and must not reappear on reopening.
  const isMounted = useRef(false);
  useEffect(() => {
    isMounted.current = true;
    return () => {
      isMounted.current = false;
    };
  }, []);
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
        <CheckoutLinkField
          control={form.control}
          name="amount"
          label={copy.amountLabel}
          hint={copy.amountHint}
          inputMode="decimal"
          placeholder="2,375.00"
        />
        <CheckoutLinkField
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
          {isPending ? "Creating link…" : "Create link"}
        </Button>
      </FieldGroup>
    </form>
  );
};
