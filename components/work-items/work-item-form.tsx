"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useState, useTransition, type FormEvent } from "react";
import { useForm } from "react-hook-form";
import { FormSelectField } from "@/components/shared/form-select-field";
import { FormTextField } from "@/components/shared/form-text-field";
import { PendingLabel } from "@/components/shared/pending-label";
import { Button } from "@/components/ui/button";
import { FieldGroup } from "@/components/ui/field";
import {
  workItemKindOptions,
  workItemPriorityOptions,
  workItemStatusLabel,
} from "@/lib/content/work-item-labels";
import type { ActionResult } from "@/lib/types/action-result";
import type { WorkItemFormInput, WorkItemInput } from "@/lib/types/models";
import { workItemInputSchema } from "@/lib/validation/work-item";

// A server action that stores the item and refreshes the list.
export type AddWorkItem = (input: WorkItemFormInput) => Promise<ActionResult>;

type WorkItemFormProps = { onAdd: AddWorkItem };

const emptyItem: WorkItemFormInput = {
  kind: "feature",
  priority: "next",
  where: "",
  change: "",
  doneWhen: "",
};

const addedMessage = `Added to your list as ${workItemStatusLabel("to_do")}.`;

export const WorkItemForm = ({ onAdd }: WorkItemFormProps) => {
  const [isPending, startTransition] = useTransition();
  const [result, setResult] = useState<ActionResult>();
  const form = useForm<WorkItemFormInput, unknown, WorkItemInput>({
    resolver: zodResolver(workItemInputSchema),
    defaultValues: emptyItem,
  });

  // The server parses the raw input with the same schema.
  const sendItem = () => {
    setResult(undefined);
    startTransition(async () => {
      const outcome = await onAdd(form.getValues());
      if (outcome.status === "success") form.reset(emptyItem);
      setResult(outcome);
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
        {result?.status === "success" && (
          <p role="status" className="text-sm text-primary">
            {addedMessage}
          </p>
        )}
        <div className="flex flex-col gap-3">
          <Button type="submit" disabled={isPending} className="self-start">
            <PendingLabel isPending={isPending} pendingText="Sending…">
              Send request
            </PendingLabel>
          </Button>
          <p className="text-sm text-muted-foreground">
            The studio keeps each item&apos;s status up to date. You can&apos;t
            edit an item after you send it, so add a follow-up if anything
            changes.
          </p>
        </div>
      </FieldGroup>
    </form>
  );
};
