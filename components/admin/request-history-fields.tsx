"use client";

import { useFormContext, useWatch } from "react-hook-form";
import { FormSelectField } from "@/components/shared/form-select-field";
import { FormTextField } from "@/components/shared/form-text-field";
import { currencyOptions } from "@/lib/content/manual-payments";
import type { ProjectOption } from "@/lib/content/project-request-options";
import type { PlanRequestHistoryInput } from "@/lib/validation/billing";

// The widest history a form holds; a payment request's has no end day and
// never offers the ended status, so that field never shows for it.
type HistoryFormValues = { history: PlanRequestHistoryInput };

type Settlement = PlanRequestHistoryInput["status"];

type RequestHistoryFieldsProps<Status extends Settlement> = {
  statusOptions: readonly ProjectOption<Status>[];
  // What the date means for each status: requested, paid or started.
  dateLabels: Record<Status, string>;
  // The admin's today, the latest day the date inputs accept.
  today: string;
};

const hasStatus = <Status extends Settlement>(
  options: readonly ProjectOption<Status>[],
  status: Settlement,
): status is Status => options.some(({ id }) => id === status);

/**
 * When a request was made and whether it was already settled outside
 * Stripe. Lives inside a FormProvider whose values hold a `history`.
 */
export const RequestHistoryFields = <Status extends Settlement>({
  statusOptions,
  dateLabels,
  today,
}: RequestHistoryFieldsProps<Status>) => {
  const { control } = useFormContext<HistoryFormValues>();
  const status = useWatch({ control, name: "history.status" });
  const isSettled = status !== "open";
  return (
    <>
      <div className="grid gap-4 sm:grid-cols-2">
        <FormSelectField
          control={control}
          name="history.status"
          label="Status"
          options={statusOptions}
        />
        <FormTextField
          control={control}
          name="history.date"
          label={hasStatus(statusOptions, status) ? dateLabels[status] : "Date"}
          type="date"
          max={today}
        />
        {/* The portal charges in USD, so only settled money picks a currency. */}
        {isSettled && (
          <FormSelectField
            control={control}
            name="history.currency"
            label="Currency"
            options={currencyOptions}
          />
        )}
        {status === "canceled" && (
          <FormTextField
            control={control}
            name="history.endedOn"
            label="Ended on"
            type="date"
            max={today}
          />
        )}
      </div>
      {isSettled && (
        <p className="text-sm text-muted-foreground">
          Recorded outside Stripe: the client gets no Checkout and sees it as
          recorded by the studio.
        </p>
      )}
    </>
  );
};
