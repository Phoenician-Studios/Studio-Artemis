"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useState, type FormEvent } from "react";
import { FormProvider, useForm, useWatch } from "react-hook-form";
import { EditRequestDialog } from "@/components/admin/edit-request-dialog";
import { FormFooter } from "@/components/admin/form-footer";
import {
  MonthlyPlanFields,
  monthlyPlanFieldsCopy,
} from "@/components/admin/monthly-plan-fields";
import { amountCopyFor } from "@/components/admin/plan-request-form";
import { ProjectLinkField } from "@/components/admin/project-link-field";
import { RequestHistoryFields } from "@/components/admin/request-history-fields";
import { useSaveAction } from "@/components/admin/use-save-action";
import { FieldGroup } from "@/components/ui/field";
import { offeredCurrencyOf } from "@/lib/content/manual-payments";
import {
  planRequestDateLabels,
  planRequestSettlementOptions,
} from "@/lib/content/request-history";
import { formatIsoDay } from "@/lib/format/date";
import type { ActionResult } from "@/lib/types/action-result";
import type { ProjectRequest, SubscriptionRequest } from "@/lib/types/models";
import {
  noProjectLink,
  planRequestEditSchema,
  type PlanRequestEdit,
  type PlanRequestEditInput,
} from "@/lib/validation/billing";
import { centsToDollars } from "@/lib/validation/dollar-amount";
import { localIsoDayOf } from "@/lib/validation/past-day";
import { isStripeBackedSubscriptionRequest } from "@/lib/validation/subscription-request";

// A server action bound to the plan request. It parses the raw values with
// the same schema.
export type SavePlanRequest = (
  values: PlanRequestEditInput,
) => Promise<ActionResult>;

type EditPlanRequestDialogProps = {
  request: SubscriptionRequest;
  // The client's projects, any of which the plan may belong to.
  projects: readonly ProjectRequest[];
  onSave: SavePlanRequest;
};

// A plan Stripe holds keeps its amount and history, so the form leaves them
// out and the server never sees them. Editable plans are open or recorded,
// never processing.
const storedValues = (request: SubscriptionRequest): PlanRequestEditInput => {
  const values = {
    projectRequestId: request.projectRequestId ?? noProjectLink,
  };
  if (isStripeBackedSubscriptionRequest(request)) return values;
  return {
    ...values,
    description: request.planName,
    amount: centsToDollars(request.monthlyAmount),
    history: {
      date: formatIsoDay(request.createdAt),
      status: request.status === "processing" ? "open" : request.status,
      currency: offeredCurrencyOf(request.currency),
      endedOn: request.canceledAt ? formatIsoDay(request.canceledAt) : "",
    },
  };
};

type EditPlanRequestFormProps = EditPlanRequestDialogProps & {
  onSaved: () => void;
};

const EditPlanRequestForm = ({
  request,
  projects,
  onSave,
  onSaved,
}: EditPlanRequestFormProps) => {
  // Read once on mount, so the limit stays put while open.
  const [today] = useState(() => localIsoDayOf(new Date()));
  const isStripeBacked = isStripeBackedSubscriptionRequest(request);
  const form = useForm<PlanRequestEditInput, unknown, PlanRequestEdit>({
    resolver: zodResolver(planRequestEditSchema),
    defaultValues: storedValues(request),
  });
  const history = useWatch({ control: form.control, name: "history" });
  const { isPending, formError, save } = useSaveAction(onSave, onSaved);

  const submit = (event: FormEvent<HTMLFormElement>) =>
    form.handleSubmit(() => save(form.getValues()))(event);

  return (
    <FormProvider {...form}>
      <form noValidate onSubmit={submit}>
        <FieldGroup>
          {!isStripeBacked && (
            <MonthlyPlanFields
              {...monthlyPlanFieldsCopy}
              {...amountCopyFor(history)}
            />
          )}
          <ProjectLinkField projects={projects} />
          {isStripeBacked ? (
            <p className="text-sm text-muted-foreground">
              Stripe handles this plan&apos;s amount, status and dates, so only
              its project can change.
            </p>
          ) : (
            <RequestHistoryFields
              statusOptions={planRequestSettlementOptions}
              dateLabels={planRequestDateLabels}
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

/** Edits a plan request: every field, or for Stripe's only its project. */
export const EditPlanRequestDialog = (props: EditPlanRequestDialogProps) => (
  <EditRequestDialog
    triggerLabel={`Edit ${props.request.planName}`}
    title="Edit plan request"
    description="The client sees the change in their portal as soon as you save."
  >
    {(onSaved) => <EditPlanRequestForm {...props} onSaved={onSaved} />}
  </EditRequestDialog>
);
