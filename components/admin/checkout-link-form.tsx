"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import type { FormEvent } from "react";
import { FormProvider, useForm } from "react-hook-form";
import {
  MonthlyPlanFields,
  type MonthlyPlanFieldsCopy,
} from "@/components/admin/monthly-plan-fields";
import {
  useCreateLink,
  type CreateCheckoutLink,
} from "@/components/admin/use-create-link";
import { Button } from "@/components/ui/button";
import { FieldGroup } from "@/components/ui/field";
import type {
  MonthlyPlanLink,
  MonthlyPlanLinkInput,
  monthlyPlanLinkSchema,
} from "@/lib/validation/billing";

// The labels and starting values of a monthly plan form: an amount and the
// plan's name.
export type CheckoutLinkFormCopy = MonthlyPlanFieldsCopy & {
  schema: typeof monthlyPlanLinkSchema;
  defaultValues: MonthlyPlanLinkInput;
  // What the submit button says; a link unless the form makes something else.
  submitLabel?: { idle: string; pending: string };
};

const createLinkLabel = { idle: "Create link", pending: "Creating link…" };

type CheckoutLinkFormProps = {
  copy: CheckoutLinkFormCopy;
  onCreate: CreateCheckoutLink<MonthlyPlanLinkInput>;
  onCreated: (url: string) => void;
};

export const CheckoutLinkForm = ({
  copy,
  onCreate,
  onCreated,
}: CheckoutLinkFormProps) => {
  const { isPending, formError, createLink } = useCreateLink(
    onCreate,
    onCreated,
  );
  const submitLabel = copy.submitLabel ?? createLinkLabel;
  const form = useForm<MonthlyPlanLinkInput, unknown, MonthlyPlanLink>({
    resolver: zodResolver(copy.schema),
    defaultValues: copy.defaultValues,
  });

  const submit = (event: FormEvent<HTMLFormElement>) =>
    form.handleSubmit(() => createLink(form.getValues()))(event);

  return (
    <FormProvider {...form}>
      <form noValidate onSubmit={submit}>
        <FieldGroup>
          <MonthlyPlanFields {...copy} />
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
