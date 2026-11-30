"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import {
  BanknotesIcon,
  LinkIcon,
  PlusIcon,
  QueueListIcon,
  TrashIcon,
} from "@heroicons/react/24/outline";
import type { FormEvent } from "react";
import { useFieldArray, useForm, type Control } from "react-hook-form";
import { AdminSelectField } from "@/components/admin/admin-select-field";
import { AdminTextField } from "@/components/admin/admin-text-field";
import { CheckoutLinkDialog } from "@/components/admin/checkout-link-dialog";
import {
  useCreateLink,
  type CreateCheckoutLink,
} from "@/components/admin/use-create-link";
import { Button } from "@/components/ui/button";
import { FieldGroup, FieldLegend, FieldSet } from "@/components/ui/field";
import {
  lineItemCategoryOptions,
  sowPhaseLines,
} from "@/lib/content/line-item-categories";
import {
  paymentLinkSchema,
  type PaymentLineItemInput,
  type PaymentLink,
  type PaymentLinkInput,
} from "@/lib/validation/billing";

export type CreatePaymentLink = CreateCheckoutLink<PaymentLinkInput>;

type PaymentLinkDialogProps = {
  clientName: string;
  onCreate: CreatePaymentLink;
  // A client with an account is asked through a payment request instead,
  // so the link becomes the secondary option.
  isSecondary?: boolean;
};

const blankLine: PaymentLineItemInput = {
  category: "",
  description: "",
  amount: "",
};

// The phases keep their names; the admin fills in each amount (half of each
// for a 50% deposit, per the terms).
const sowPhaseInputs: PaymentLineItemInput[] = sowPhaseLines.map(
  ({ category, description }) => ({ category, description, amount: "" }),
);

const isBlankLine = ({ category, description, amount }: PaymentLineItemInput) =>
  !category && !description.trim() && !amount.trim();

type LineItemFieldsProps = {
  control: Control<PaymentLinkInput, unknown, PaymentLink>;
  index: number;
  onRemove?: () => void;
};

const LineItemFields = ({ control, index, onRemove }: LineItemFieldsProps) => (
  // The legend must be the fieldset's first child to name the group.
  <FieldSet className="relative rounded-2xl border border-border p-4">
    <FieldLegend variant="label" className="float-left">
      Line {index + 1}
    </FieldLegend>
    {onRemove && (
      <Button
        type="button"
        variant="ghost"
        size="icon-sm"
        className="absolute top-3 right-3"
        onClick={onRemove}
        aria-label={`Remove line ${index + 1}`}
      >
        <TrashIcon aria-hidden />
      </Button>
    )}
    <AdminSelectField
      control={control}
      name={`lineItems.${index}.category`}
      label="Category"
      placeholder="Choose a category"
      options={lineItemCategoryOptions}
    />
    <AdminTextField
      control={control}
      name={`lineItems.${index}.description`}
      label="Description"
    />
    <AdminTextField
      control={control}
      name={`lineItems.${index}.amount`}
      label="Amount (USD, before tax)"
      inputMode="decimal"
      placeholder="2,375.00"
    />
  </FieldSet>
);

type PaymentLinkFormProps = {
  onCreate: CreatePaymentLink;
  onCreated: (url: string) => void;
};

const PaymentLinkForm = ({ onCreate, onCreated }: PaymentLinkFormProps) => {
  const { isPending, formError, createLink } = useCreateLink(
    onCreate,
    onCreated,
  );
  const form = useForm<PaymentLinkInput, unknown, PaymentLink>({
    resolver: zodResolver(paymentLinkSchema),
    defaultValues: { lineItems: [blankLine] },
  });
  const lines = useFieldArray({ control: form.control, name: "lineItems" });
  const listError = form.formState.errors.lineItems?.root?.message;

  // Fills a blank form, but adds to one the admin has started, so nothing
  // already entered is lost.
  const addSowPhases = () => {
    const current = form.getValues("lineItems");
    if (current.every(isBlankLine)) {
      lines.replace(sowPhaseInputs);
      return;
    }
    lines.append(sowPhaseInputs);
  };

  const submit = (event: FormEvent<HTMLFormElement>) =>
    form.handleSubmit(() => createLink(form.getValues()))(event);

  return (
    <form noValidate onSubmit={submit}>
      <FieldGroup>
        <p className="text-sm text-muted-foreground">
          Bill each service on its own line. Put any source code, app file or
          template handover on a separate, taxable line.
        </p>
        <Button type="button" variant="outline" onClick={addSowPhases}>
          <QueueListIcon aria-hidden />
          Use SOW phases
        </Button>
        {lines.fields.map((line, index) => (
          <LineItemFields
            key={line.id}
            control={form.control}
            index={index}
            onRemove={
              lines.fields.length > 1 ? () => lines.remove(index) : undefined
            }
          />
        ))}
        <Button
          type="button"
          variant="outline"
          onClick={() => lines.append(blankLine)}
        >
          <PlusIcon aria-hidden />
          Add line
        </Button>
        {listError && (
          <p role="alert" className="text-sm text-destructive">
            {listError}
          </p>
        )}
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

export const PaymentLinkDialog = ({
  clientName,
  onCreate,
  isSecondary = false,
}: PaymentLinkDialogProps) => (
  <CheckoutLinkDialog
    triggerLabel={isSecondary ? "Create payment link" : "Request payment"}
    triggerIcon={isSecondary ? LinkIcon : BanknotesIcon}
    triggerVariant={isSecondary ? "outline" : "default"}
    title="Request a payment"
    description={`Creates a Stripe Checkout link for ${clientName}, itemized line by line. Send it to them yourself; it expires after 24 hours.`}
  >
    {(onCreated) => (
      <PaymentLinkForm onCreate={onCreate} onCreated={onCreated} />
    )}
  </CheckoutLinkDialog>
);
