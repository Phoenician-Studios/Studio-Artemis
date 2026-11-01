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
import {
  paymentLinkSchema,
  type PaymentLink,
  type PaymentLinkInput,
} from "@/lib/validation/billing";

type PaymentLinkFormProps = {
  onCreate: (form: PaymentLinkInput) => Promise<ActionResult<{ url: string }>>;
  onCreated: (url: string) => void;
};

type PaymentLinkFieldProps = Pick<
  ComponentProps<"input">,
  "inputMode" | "placeholder"
> & {
  control: Control<PaymentLinkInput, unknown, PaymentLink>;
  name: FieldPath<PaymentLinkInput>;
  label: string;
  hint?: string;
};

const PaymentLinkField = ({
  control,
  name,
  label,
  hint,
  ...inputProps
}: PaymentLinkFieldProps) => (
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

// The terms ask for a 50% deposit up front, the most common request.
const defaultValues: PaymentLinkInput = {
  amount: "",
  description: "Project deposit (50%)",
};

export const PaymentLinkForm = ({
  onCreate,
  onCreated,
}: PaymentLinkFormProps) => {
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
    resolver: zodResolver(paymentLinkSchema),
    defaultValues,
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
        <PaymentLinkField
          control={form.control}
          name="amount"
          label="Amount (USD)"
          inputMode="decimal"
          placeholder="2,375.00"
        />
        <PaymentLinkField
          control={form.control}
          name="description"
          label="Description"
          hint="Shown to the client on Checkout and their receipt."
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
