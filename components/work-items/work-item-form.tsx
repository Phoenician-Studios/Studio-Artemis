"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useState, useTransition, type FormEvent } from "react";
import { useForm } from "react-hook-form";
import type { z } from "zod";
import { useMountedRef } from "@/components/shared/use-mounted-ref";
import { FormSelectField } from "@/components/shared/form-select-field";
import { FormTextField } from "@/components/shared/form-text-field";
import { PendingLabel } from "@/components/shared/pending-label";
import { Button } from "@/components/ui/button";
import { FieldGroup } from "@/components/ui/field";
import { formatIsoDay } from "@/lib/format/date";
import { localIsoDayOf } from "@/lib/validation/past-day";
import {
  workItemKindOptions,
  workItemPriorityOptions,
  workItemStatusLabel,
  workItemStatusOptions,
} from "@/lib/content/work-item-labels";
import type { ActionResult } from "@/lib/types/action-result";
import type {
  AdminWorkItemInput,
  WorkItem,
  WorkItemEditFormInput,
  WorkItemFormInput,
  WorkItemInput,
  WorkItemKind,
} from "@/lib/types/models";
import {
  adminWorkItemInputSchema,
  workItemEditSchema,
  workItemInputSchema,
} from "@/lib/validation/work-item";

// Every field any variant shows; admins add status and date, and order when
// editing.
export type WorkItemFormValues = WorkItemFormInput &
  Partial<Pick<WorkItemEditFormInput, "status" | "order" | "createdAt">>;

// A server action that stores the item and refreshes the list. It parses the
// raw values with the variant's schema.
export type SubmitWorkItem = (
  values: WorkItemFormValues,
) => Promise<ActionResult>;

type ParsedWorkItemForm =
  WorkItemInput | AdminWorkItemInput | z.output<typeof workItemEditSchema>;

type WorkItemFormVariant = {
  schema: z.ZodType<ParsedWorkItemForm, WorkItemFormValues>;
  showStatus: boolean;
  showOrder: boolean;
  // Admins date an item to back-fill past work.
  showDate: boolean;
  submitLabel: string;
  pendingLabel: string;
  // Shown after a save that clears the form for the next item. Without it the
  // form keeps the values and leaves the next step to `onSaved`.
  savedMessage?: string;
  note?: string;
};

const variants = {
  // A client adding to their own list.
  client: {
    schema: workItemInputSchema,
    showStatus: false,
    showOrder: false,
    showDate: false,
    submitLabel: "Send request",
    pendingLabel: "Sending…",
    savedMessage: `Added to your list as ${workItemStatusLabel("to_do")}.`,
    note: "The studio keeps each item's status up to date. You can't edit an item after you send it, so add a follow-up if anything changes.",
  },
  // An admin adding to a client's list.
  admin: {
    schema: adminWorkItemInputSchema,
    showStatus: true,
    showOrder: false,
    showDate: true,
    submitLabel: "Add item",
    pendingLabel: "Adding…",
    savedMessage: "Added to the end of the list.",
  },
  // An admin changing an item already on the list.
  edit: {
    schema: workItemEditSchema,
    showStatus: true,
    showOrder: true,
    showDate: true,
    submitLabel: "Save changes",
    pendingLabel: "Saving…",
  },
} as const satisfies Record<string, WorkItemFormVariant>;

type WorkItemFormProps = { onSubmit: SubmitWorkItem } & (
  | {
      variant?: "client" | "admin";
      // The type a new item starts as, such as from a "Report a bug" button.
      initialKind?: WorkItemKind;
    }
  | {
      variant: "edit";
      item: WorkItem;
      // Runs once the changes are saved, such as closing the dialog.
      onSaved: () => void;
    }
);

const emptyItem: WorkItemFormValues = {
  kind: "feature",
  priority: "next",
  where: "",
  change: "",
  doneWhen: "",
};

const initialValuesFor = (
  props: WorkItemFormProps,
  today: string,
): WorkItemFormValues => {
  if (props.variant === "edit") {
    const {
      kind,
      priority,
      where,
      change,
      doneWhen,
      status,
      order,
      createdAt,
    } = props.item;
    return {
      kind,
      priority,
      where,
      change,
      doneWhen: doneWhen ?? "",
      status,
      order: String(order),
      createdAt: formatIsoDay(createdAt),
    };
  }
  const newItem = { ...emptyItem, kind: props.initialKind ?? emptyItem.kind };
  if (props.variant === "admin") {
    return { ...newItem, status: "to_do", createdAt: today };
  }
  return newItem;
};

export const WorkItemForm = (props: WorkItemFormProps) => {
  const variant: WorkItemFormVariant = variants[props.variant ?? "client"];
  // Read once on mount, so the default and the limit stay put while open.
  const [today] = useState(() => localIsoDayOf(new Date()));
  const initialValues = initialValuesFor(props, today);
  const [isPending, startTransition] = useTransition();
  const [result, setResult] = useState<ActionResult>();
  // An edit dialog may close before the save finishes.
  const isMounted = useMountedRef();
  const form = useForm<WorkItemFormValues, unknown, ParsedWorkItemForm>({
    resolver: zodResolver(variant.schema),
    defaultValues: initialValues,
  });

  // The server parses the raw values with the same schema.
  const sendItem = () => {
    setResult(undefined);
    startTransition(async () => {
      const outcome = await props.onSubmit(form.getValues());
      if (!isMounted.current) return;
      setResult(outcome);
      if (outcome.status === "error") return;
      if (variant.savedMessage) form.reset(initialValues);
      if (props.variant === "edit") props.onSaved();
    });
  };

  const submit = (event: FormEvent<HTMLFormElement>) =>
    form.handleSubmit(sendItem)(event);

  return (
    <form noValidate onSubmit={submit}>
      <FieldGroup>
        <div className="grid gap-4 sm:grid-cols-2">
          <FormSelectField
            control={form.control}
            name="kind"
            label="Type"
            options={workItemKindOptions}
          />
          <FormSelectField
            control={form.control}
            name="priority"
            label="Priority"
            options={workItemPriorityOptions}
          />
          {variant.showStatus && (
            <FormSelectField
              control={form.control}
              name="status"
              label="Status"
              options={workItemStatusOptions}
            />
          )}
          {variant.showOrder && (
            <FormTextField
              control={form.control}
              name="order"
              label="Order"
              inputMode="numeric"
            />
          )}
          {variant.showDate && (
            <FormTextField
              control={form.control}
              name="createdAt"
              label="Date"
              type="date"
              max={today}
              hint="When it was asked for. Pick an earlier day to back-fill past work."
            />
          )}
        </div>
        <FormTextField
          control={form.control}
          name="where"
          label="Where"
          placeholder="Home + Services"
          hint="The page or part of the site, like the header or the contact form."
        />
        <FormTextField
          control={form.control}
          name="change"
          label="Exact change"
          hint="What should change. Paste the exact wording or a link if you have one."
          multiline
        />
        <FormTextField
          control={form.control}
          name="doneWhen"
          label="Done when / dependency (optional)"
          hint="How you'll know it's done, or what it's waiting on."
          multiline
        />
        {result?.status === "error" && (
          <p role="alert" className="text-sm text-destructive">
            {result.message}
          </p>
        )}
        {result?.status === "success" && variant.savedMessage && (
          <p role="status" className="text-sm text-primary">
            {variant.savedMessage}
          </p>
        )}
        <div className="flex flex-col gap-3">
          <Button type="submit" disabled={isPending} className="self-start">
            <PendingLabel
              isPending={isPending}
              pendingText={variant.pendingLabel}
            >
              {variant.submitLabel}
            </PendingLabel>
          </Button>
          {variant.note && (
            <p className="text-sm text-muted-foreground">{variant.note}</p>
          )}
        </div>
      </FieldGroup>
    </form>
  );
};
