"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useState, type FormEvent } from "react";
import { FormProvider, useForm } from "react-hook-form";
import { EditRequestDialog } from "@/components/admin/edit-request-dialog";
import { FormFooter } from "@/components/admin/form-footer";
import { PaymentRequestServicesFields } from "@/components/admin/payment-request-services-fields";
import { ProjectLinkField } from "@/components/admin/project-link-field";
import { RequestHistoryFields } from "@/components/admin/request-history-fields";
import { useSaveAction } from "@/components/admin/use-save-action";
import { FormTextField } from "@/components/shared/form-text-field";
import { FieldGroup } from "@/components/ui/field";
import { offeredCurrencyOf } from "@/lib/content/manual-payments";
import { describePaymentRequest } from "@/lib/content/payment-requests";
import {
  paymentRequestDateLabels,
  paymentRequestSettlementOptions,
} from "@/lib/content/request-history";
import { formatIsoDay } from "@/lib/format/date";
import type { ActionResult } from "@/lib/types/action-result";
import type { PaymentRequest, ProjectRequest } from "@/lib/types/models";
import {
  noProjectLink,
  paymentRequestEditSchema,
  type PaymentRequestEdit,
  type PaymentRequestEditInput,
} from "@/lib/validation/billing";
import { centsToDollars } from "@/lib/validation/dollar-amount";
import { localIsoDayOf } from "@/lib/validation/past-day";
import { isStripeBackedPaymentRequest } from "@/lib/validation/payment-request";

// A server action bound to the request. It parses the raw values with the
// same schema.
export type SavePaymentRequest = (
  values: PaymentRequestEditInput,
) => Promise<ActionResult>;

type EditPaymentRequestDialogProps = {
  request: PaymentRequest;
  // The client's projects, any of which the request may belong to.
  projects: readonly ProjectRequest[];
  onSave: SavePaymentRequest;
};

// A request Stripe holds keeps its services and history, so the form leaves
// them out and the server never sees them.
const storedValues = (request: PaymentRequest): PaymentRequestEditInput => {
  const values = {
    note: request.note ?? "",
    projectRequestId: request.projectRequestId ?? noProjectLink,
  };
  if (isStripeBackedPaymentRequest(request)) return values;
  return {
    ...values,
    items: request.items.map(({ description, amount }) => ({
      description,
      amount: centsToDollars(amount),
    })),
    history: {
      date: formatIsoDay(request.createdAt),
      status: request.status === "paid" ? "paid" : "open",
      currency: offeredCurrencyOf(request.currency),
    },
  };
};

type EditPaymentRequestFormProps = EditPaymentRequestDialogProps & {
  onSaved: () => void;
};

const EditPaymentRequestForm = ({
  request,
  projects,
  onSave,
  onSaved,
}: EditPaymentRequestFormProps) => {
  // Read once on mount, so the limit stays put while open.
  const [today] = useState(() => localIsoDayOf(new Date()));
  const isStripeBacked = isStripeBackedPaymentRequest(request);
  const form = useForm<PaymentRequestEditInput, unknown, PaymentRequestEdit>({
    resolver: zodResolver(paymentRequestEditSchema),
    defaultValues: storedValues(request),
  });
  const { isPending, formError, save } = useSaveAction(onSave, onSaved);

  const submit = (event: FormEvent<HTMLFormElement>) =>
    form.handleSubmit(() => save(form.getValues()))(event);

  return (
    <FormProvider {...form}>
      <form noValidate onSubmit={submit}>
        <FieldGroup>
          {!isStripeBacked && <PaymentRequestServicesFields />}
          <FormTextField
            control={form.control}
            name="note"
            label="Note for the client (optional)"
            multiline
          />
          <ProjectLinkField projects={projects} />
          {isStripeBacked ? (
            <p className="text-sm text-muted-foreground">
              Stripe handles this request&apos;s amount, status and dates, so
              only its note and project can change.
            </p>
          ) : (
            <RequestHistoryFields
              statusOptions={paymentRequestSettlementOptions}
              dateLabels={paymentRequestDateLabels}
              today={today}
            />
          )}
          <FormFooter
            formError={formError}
            isPending={isPending}
            submitLabel="Save changes"
            pendingLabel="Saving…"
          />
        </FieldGroup>
      </form>
    </FormProvider>
  );
};

/** Edits a payment request: every field, or for Stripe's only some. */
export const EditPaymentRequestDialog = (
  props: EditPaymentRequestDialogProps,
) => (
  <EditRequestDialog
    triggerLabel={`Edit the request for ${describePaymentRequest(props.request.items)}`}
    title="Edit payment request"
    description="The client sees the change in their portal as soon as you save."
  >
    {(onSaved) => <EditPaymentRequestForm {...props} onSaved={onSaved} />}
  </EditRequestDialog>
);
