"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useState, useTransition, type FormEvent } from "react";
import { FormProvider, useForm, useWatch } from "react-hook-form";
import {
  emptyServiceItem,
  PaymentRequestServicesFields,
} from "@/components/admin/payment-request-services-fields";
import { RequestHistoryFields } from "@/components/admin/request-history-fields";
import { FormTextField } from "@/components/shared/form-text-field";
import { useMountedRef } from "@/components/shared/use-mounted-ref";
import { Button } from "@/components/ui/button";
import { FieldGroup } from "@/components/ui/field";
import {
  paymentRequestDateLabels,
  paymentRequestSettlementOptions,
} from "@/lib/content/request-history";
import type { ActionResult } from "@/lib/types/action-result";
import {
  paymentRequestFormSchema,
  type ParsedPaymentRequestForm,
  type PaymentRequestFormInput,
} from "@/lib/validation/billing";
import { localIsoDayOf } from "@/lib/validation/past-day";

export type CreatePaymentRequest = (
  form: PaymentRequestFormInput,
) => Promise<ActionResult<{ url: string }>>;

// Lines to start from, such as one per selected work item. The admin still
// sets each amount, and can edit, merge or add lines.
export type PaymentRequestPrefill = {
  descriptions: readonly string[];
  // The work items the request bills, sent along unseen.
  workItemIds: readonly string[];
};

// What the admin made: a request the client pays, or one recorded as paid.
export type CreatedPaymentRequest = { url: string; isRecordedPaid: boolean };

type PaymentRequestFormProps = {
  onCreate: CreatePaymentRequest;
  onCreated: (created: CreatedPaymentRequest) => void;
  prefill?: PaymentRequestPrefill;
};

const initialItemsFor = (prefill?: PaymentRequestPrefill) =>
  prefill?.descriptions.length
    ? prefill.descriptions.map((description) => ({ description, amount: "" }))
    : [emptyServiceItem];

const submitLabels = {
  open: { idle: "Send request", pending: "Sending…" },
  paid: { idle: "Record as paid", pending: "Recording…" },
} as const;

export const PaymentRequestForm = ({
  onCreate,
  onCreated,
  prefill,
}: PaymentRequestFormProps) => {
  const [isPending, startTransition] = useTransition();
  const [formError, setFormError] = useState<string>();
  // Read once on mount, so the default and the limit stay put while open.
  const [today] = useState(() => localIsoDayOf(new Date()));
  const isMounted = useMountedRef();
  const form = useForm<
    PaymentRequestFormInput,
    unknown,
    ParsedPaymentRequestForm
  >({
    resolver: zodResolver(paymentRequestFormSchema),
    defaultValues: {
      items: initialItemsFor(prefill),
      note: "",
      history: { date: today, status: "open", currency: "usd" },
    },
  });
  const status =
    useWatch({ control: form.control, name: "history.status" }) ?? "open";
  const submitLabel = submitLabels[status];

  // The server parses the raw input with the same schema, so it gets the
  // values as typed rather than the client's parsed cents.
  const sendRequest = () => {
    setFormError(undefined);
    startTransition(async () => {
      const values = form.getValues();
      const result = await onCreate({
        ...values,
        ...(prefill?.workItemIds.length && {
          workItemIds: [...prefill.workItemIds],
        }),
      });
      if (!isMounted.current) return;
      if (result.status === "error") {
        setFormError(result.message);
        return;
      }
      onCreated({
        url: result.url,
        isRecordedPaid: values.history?.status === "paid",
      });
    });
  };

  const submit = (event: FormEvent<HTMLFormElement>) =>
    form.handleSubmit(sendRequest)(event);

  return (
    <FormProvider {...form}>
      <form noValidate onSubmit={submit}>
        <FieldGroup>
          <PaymentRequestServicesFields />
          <FormTextField
            control={form.control}
            name="note"
            label="Note for the client (optional)"
            hint="Shown above the services on their payment page."
            multiline
          />
          <RequestHistoryFields
            statusOptions={paymentRequestSettlementOptions}
            dateLabels={paymentRequestDateLabels}
            today={today}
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
    </FormProvider>
  );
};
