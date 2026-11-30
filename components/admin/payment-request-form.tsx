"use client";

import { PlusIcon, TrashIcon } from "@heroicons/react/24/outline";
import { zodResolver } from "@hookform/resolvers/zod";
import { useState, useTransition, type FormEvent } from "react";
import {
  useFieldArray,
  useForm,
  useWatch,
  type Control,
} from "react-hook-form";
import { AdminSelectField } from "@/components/admin/admin-select-field";
import { AdminTextField } from "@/components/admin/admin-text-field";
import { useMountedRef } from "@/components/admin/use-mounted-ref";
import { Button } from "@/components/ui/button";
import { FieldGroup } from "@/components/ui/field";
import { lineItemCategoryOptions } from "@/lib/content/line-item-categories";
import { formatUsd } from "@/lib/format/currency";
import type { ActionResult } from "@/lib/types/action-result";
import {
  paymentRequestFormSchema,
  previewTotalCents,
  type ParsedPaymentRequestForm,
  type PaymentRequestFormInput,
} from "@/lib/validation/billing";
import { maxPaymentRequestItems } from "@/lib/validation/payment-request";

export type CreatePaymentRequest = (
  form: PaymentRequestFormInput,
) => Promise<ActionResult<{ url: string }>>;

type PaymentRequestFormProps = {
  onCreate: CreatePaymentRequest;
  onCreated: (url: string) => void;
};

type FormControl = Control<
  PaymentRequestFormInput,
  unknown,
  ParsedPaymentRequestForm
>;

const emptyItem = { category: "", description: "", amount: "" };

const RunningTotal = ({ control }: { control: FormControl }) => {
  const items = useWatch({ control, name: "items" });
  const total = previewTotalCents(items.map(({ amount }) => amount));
  return (
    <div className="flex items-baseline justify-between border-t border-border pt-4">
      <span className="font-medium">Total</span>
      <output aria-label="Total" className="font-heading text-lg font-bold">
        <span className="tabular-nums">{formatUsd(total)}</span>
      </output>
    </div>
  );
};

export const PaymentRequestForm = ({
  onCreate,
  onCreated,
}: PaymentRequestFormProps) => {
  const [isPending, startTransition] = useTransition();
  const [formError, setFormError] = useState<string>();
  const isMounted = useMountedRef();
  const form = useForm<
    PaymentRequestFormInput,
    unknown,
    ParsedPaymentRequestForm
  >({
    resolver: zodResolver(paymentRequestFormSchema),
    defaultValues: { items: [emptyItem], note: "" },
  });
  const services = useFieldArray({ control: form.control, name: "items" });
  const listError = form.formState.errors.items?.root?.message;

  // The server parses the raw input with the same schema, so it gets the
  // values as typed rather than the client's parsed cents.
  const sendRequest = () => {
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
    form.handleSubmit(sendRequest)(event);

  return (
    <form noValidate onSubmit={submit}>
      <FieldGroup>
        <ol className="flex flex-col gap-4">
          {services.fields.map((service, index) => (
            <li
              key={service.id}
              className="grid gap-3 sm:grid-cols-[1fr_9rem_auto] sm:items-start"
            >
              <div className="sm:col-span-3">
                <AdminSelectField
                  control={form.control}
                  name={`items.${index}.category`}
                  label={`Category ${index + 1}`}
                  placeholder="Choose a category"
                  options={lineItemCategoryOptions}
                />
              </div>
              <AdminTextField
                control={form.control}
                name={`items.${index}.description`}
                label={`Service ${index + 1}`}
                placeholder="Homepage design"
              />
              <AdminTextField
                control={form.control}
                name={`items.${index}.amount`}
                label={`Amount ${index + 1} (USD)`}
                inputMode="decimal"
                placeholder="1,200"
              />
              <Button
                type="button"
                variant="ghost"
                size="icon"
                className="justify-self-end sm:mt-6"
                aria-label={`Remove service ${index + 1}`}
                disabled={services.fields.length === 1}
                onClick={() => services.remove(index)}
              >
                <TrashIcon aria-hidden />
              </Button>
            </li>
          ))}
        </ol>
        <Button
          type="button"
          variant="outline"
          className="self-start"
          disabled={services.fields.length >= maxPaymentRequestItems}
          onClick={() => services.append(emptyItem)}
        >
          <PlusIcon aria-hidden />
          Add service
        </Button>
        {listError && (
          <p role="alert" className="text-sm text-destructive">
            {listError}
          </p>
        )}
        <AdminTextField
          control={form.control}
          name="note"
          label="Note for the client (optional)"
          hint="Shown above the services on their payment page."
          multiline
        />
        <RunningTotal control={form.control} />
        {formError && (
          <p role="alert" className="text-sm text-destructive">
            {formError}
          </p>
        )}
        <Button type="submit" disabled={isPending}>
          {isPending ? "Sending…" : "Send request"}
        </Button>
      </FieldGroup>
    </form>
  );
};
