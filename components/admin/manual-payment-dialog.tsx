"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { PencilSquareIcon, PlusIcon } from "@heroicons/react/24/outline";
import { useState, useTransition, type FormEvent } from "react";
import { useForm, useWatch } from "react-hook-form";
import { FormSelectField } from "@/components/shared/form-select-field";
import { FormTextField } from "@/components/shared/form-text-field";
import { PendingLabel } from "@/components/shared/pending-label";
import { useMountedRef } from "@/components/shared/use-mounted-ref";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { FieldGroup } from "@/components/ui/field";
import {
  currencyOptions,
  offeredCurrencyOf,
} from "@/lib/content/manual-payments";
import { formatDate, formatIsoDay } from "@/lib/format/date";
import type { ActionResult } from "@/lib/types/action-result";
import type {
  ManualPaymentFormInput,
  ManualPaymentInput,
  Payment,
} from "@/lib/types/models";
import { localIsoDayOf } from "@/lib/validation/past-day";
import { centsToDollars } from "@/lib/validation/dollar-amount";
import { manualPaymentInputSchema } from "@/lib/validation/payment";

// A server action bound to the project, or to the payment being edited. It
// parses the raw values with the same schema.
export type SaveManualPayment = (
  values: ManualPaymentFormInput,
) => Promise<ActionResult>;

type ManualPaymentDialogProps = { onSave: SaveManualPayment } & (
  { variant: "add" } | { variant: "edit"; payment: Payment }
);

const newPaymentValues = (today: string): ManualPaymentFormInput => ({
  amount: "",
  currency: "usd",
  paidOn: today,
  note: "",
  stripeReference: "",
});

const storedPaymentValues = (payment: Payment): ManualPaymentFormInput => ({
  amount: centsToDollars(payment.amount),
  currency: offeredCurrencyOf(payment.currency),
  paidOn: formatIsoDay(payment.createdAt),
  note: payment.note ?? "",
  stripeReference: payment.stripeReference ?? "",
});

const copyFor = {
  add: {
    title: "Record a payment",
    description:
      "For money the client paid outside the portal, like a bank transfer, cash or an earlier Stripe invoice. It counts toward the project's total and shows in the client's billing.",
    submit: "Record payment",
    pending: "Recording…",
  },
  edit: {
    title: "Edit payment",
    description:
      "The client sees the change in their billing as soon as you save.",
    submit: "Save changes",
    pending: "Saving…",
  },
} as const;

type ManualPaymentFormProps = {
  // The payment being edited; left out to record a new one.
  payment?: Payment;
  submitLabel: string;
  pendingLabel: string;
  onSave: SaveManualPayment;
  onSaved: () => void;
};

const ManualPaymentForm = ({
  payment,
  submitLabel,
  pendingLabel,
  onSave,
  onSaved,
}: ManualPaymentFormProps) => {
  const [isPending, startTransition] = useTransition();
  const [formError, setFormError] = useState<string>();
  // Read once on mount, so the default and the limit stay put while open.
  const [today] = useState(() => localIsoDayOf(new Date()));
  // The dialog may close before the save finishes.
  const isMounted = useMountedRef();
  const form = useForm<ManualPaymentFormInput, unknown, ManualPaymentInput>({
    resolver: zodResolver(manualPaymentInputSchema),
    defaultValues: payment
      ? storedPaymentValues(payment)
      : newPaymentValues(today),
  });

  // Stripe's record fills these in on save, so they can't be typed.
  const fromStripe = Boolean(
    useWatch({ control: form.control, name: "stripeReference" })?.trim(),
  );

  const sendPayment = () => {
    setFormError(undefined);
    startTransition(async () => {
      const result = await onSave(form.getValues());
      if (!isMounted.current) return;
      if (result.status === "error") {
        setFormError(result.message);
        return;
      }
      onSaved();
    });
  };

  const submit = (event: FormEvent<HTMLFormElement>) =>
    form.handleSubmit(sendPayment)(event);

  return (
    <form noValidate onSubmit={submit}>
      <FieldGroup>
        <div className="grid gap-4 sm:grid-cols-2">
          <FormTextField
            control={form.control}
            name="amount"
            label="Amount"
            inputMode="decimal"
            placeholder="2,375.50"
            disabled={fromStripe}
          />
          <FormSelectField
            control={form.control}
            name="currency"
            label="Currency"
            options={currencyOptions}
            disabled={fromStripe}
          />
        </div>
        <FormTextField
          control={form.control}
          name="paidOn"
          label="Paid on"
          type="date"
          max={today}
          disabled={fromStripe}
        />
        <FormTextField
          control={form.control}
          name="stripeReference"
          label="Stripe invoice or payment ID (optional)"
          placeholder="in_… or pi_…"
          hint="If it was paid in Stripe, the client gets Stripe's receipt. The amount, currency and date come from Stripe."
        />
        <FormTextField
          control={form.control}
          name="note"
          label="Note (optional)"
          hint="How it was paid, like a bank transfer. The client sees this as the payment's title."
        />
        {formError && (
          <p role="alert" className="text-sm text-destructive">
            {formError}
          </p>
        )}
        <Button type="submit" disabled={isPending} className="self-start">
          <PendingLabel isPending={isPending} pendingText={pendingLabel}>
            {submitLabel}
          </PendingLabel>
        </Button>
      </FieldGroup>
    </form>
  );
};

/** Records, or edits, a payment the client made outside Stripe. */
export const ManualPaymentDialog = ({
  onSave,
  ...props
}: ManualPaymentDialogProps) => {
  const [open, setOpen] = useState(false);
  const copy = copyFor[props.variant];

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        {props.variant === "edit" ? (
          <Button
            variant="outline"
            size="icon-sm"
            aria-label={`Edit payment from ${formatDate(props.payment.createdAt)}`}
            title="Edit payment"
          >
            <PencilSquareIcon aria-hidden />
          </Button>
        ) : (
          <Button variant="outline">
            <PlusIcon aria-hidden />
            Record payment
          </Button>
        )}
      </DialogTrigger>
      <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-md">
        <DialogHeader>
          <DialogTitle className="font-heading text-xl">
            {copy.title}
          </DialogTitle>
          <DialogDescription>{copy.description}</DialogDescription>
        </DialogHeader>
        <ManualPaymentForm
          payment={props.variant === "edit" ? props.payment : undefined}
          submitLabel={copy.submit}
          pendingLabel={copy.pending}
          onSave={onSave}
          onSaved={() => setOpen(false)}
        />
      </DialogContent>
    </Dialog>
  );
};
