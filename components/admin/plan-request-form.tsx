"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useState, type FormEvent } from "react";
import { FormProvider, useForm, useWatch } from "react-hook-form";
import {
  MonthlyPlanFields,
  monthlyPlanFieldsCopy,
} from "@/components/admin/monthly-plan-fields";
import { PlanServiceField } from "@/components/admin/plan-service-field";
import { RequestHistoryFields } from "@/components/admin/request-history-fields";
import {
  useCreateLink,
  type CreateCheckoutLink,
} from "@/components/admin/use-create-link";
import { Button } from "@/components/ui/button";
import { FieldGroup } from "@/components/ui/field";
import {
  planRequestDateLabels,
  planRequestSettlementOptions,
} from "@/lib/content/request-history";
import {
  planRequestFormSchema,
  type ParsedPlanRequestForm,
  type PlanRequestFormInput,
  type PlanRequestHistoryInput,
} from "@/lib/validation/billing";
import { localIsoDayOf } from "@/lib/validation/past-day";
import { customPlanId } from "@/lib/validation/subscription";

export type CreatePlanRequest = CreateCheckoutLink<PlanRequestFormInput>;

// What the admin made: a plan the client starts, or one recorded as run
// outside Stripe.
export type CreatedPlanRequest = { url: string; isRecorded: boolean };

type PlanRequestFormProps = {
  onCreate: CreatePlanRequest;
  onCreated: (created: CreatedPlanRequest) => void;
};

const submitLabels = {
  open: { idle: "Send to portal", pending: "Sending…" },
  settled: { idle: "Record plan", pending: "Recording…" },
} as const;

// A recorded plan isn't charged to a card, and may be in any currency.
export const amountCopyFor = (history: PlanRequestHistoryInput | undefined) =>
  history && history.status !== "open"
    ? {
        amountLabel: `Monthly amount (${history.currency.toUpperCase()}, before tax)`,
        amountHint: "What the client pays each month outside Stripe.",
      }
    : monthlyPlanFieldsCopy;

/** A monthly plan for a client with a portal, sent or recorded. */
export const PlanRequestForm = ({
  onCreate,
  onCreated,
}: PlanRequestFormProps) => {
  // Read once on mount, so the default and the limit stay put while open.
  const [today] = useState(() => localIsoDayOf(new Date()));
  const form = useForm<PlanRequestFormInput, unknown, ParsedPlanRequestForm>({
    resolver: zodResolver(planRequestFormSchema),
    defaultValues: {
      plan: customPlanId,
      amount: "",
      description: "",
      history: { date: today, status: "open", currency: "usd", endedOn: "" },
    },
  });
  const plan = useWatch({ control: form.control, name: "plan" });
  const history = useWatch({ control: form.control, name: "history" });
  const isRecorded = history !== undefined && history.status !== "open";
  const { isPending, formError, createLink } = useCreateLink(onCreate, (url) =>
    onCreated({ url, isRecorded }),
  );
  const submitLabel = submitLabels[isRecorded ? "settled" : "open"];

  const submit = (event: FormEvent<HTMLFormElement>) =>
    form.handleSubmit(() => createLink(form.getValues()))(event);

  return (
    <FormProvider {...form}>
      <form noValidate onSubmit={submit}>
        <FieldGroup>
          <PlanServiceField />
          <MonthlyPlanFields
            hidesName={plan !== customPlanId}
            {...monthlyPlanFieldsCopy}
            {...amountCopyFor(history)}
          />
          <RequestHistoryFields
            statusOptions={planRequestSettlementOptions}
            dateLabels={planRequestDateLabels}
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
