"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useState, type FormEvent } from "react";
import { useForm } from "react-hook-form";
import { FormFooter } from "@/components/admin/form-footer";
import { useSaveAction } from "@/components/admin/use-save-action";
import { FormTextField } from "@/components/shared/form-text-field";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { FieldGroup } from "@/components/ui/field";
import type { ActionResult } from "@/lib/types/action-result";
import type {
  Agreement,
  AgreementLine,
  AgreementPrices,
  AgreementPricesInput,
} from "@/lib/types/models";
import { agreementPricesSchema } from "@/lib/validation/agreement";
import { centsToDollars } from "@/lib/validation/dollar-amount";

export type ConfirmAgreementPrices = (
  values: AgreementPricesInput,
) => Promise<ActionResult>;

type AgreementPricesFormProps = {
  agreement: Pick<Agreement, "oneTimeLines" | "monthlyLines">;
  onConfirm: ConfirmAgreementPrices;
  onSaved: () => void;
};

const typedAmounts = (lines: readonly AgreementLine[]) =>
  lines.map(({ amount }) => ({ amount: centsToDollars(amount) }));

const AgreementPricesForm = ({
  agreement: { oneTimeLines, monthlyLines },
  onConfirm,
  onSaved,
}: AgreementPricesFormProps) => {
  const { isPending, formError, save } = useSaveAction(onConfirm, onSaved);
  const form = useForm<AgreementPricesInput, unknown, AgreementPrices>({
    resolver: zodResolver(agreementPricesSchema),
    defaultValues: {
      oneTime: typedAmounts(oneTimeLines),
      monthly: typedAmounts(monthlyLines),
    },
  });

  // The server parses the raw input with the same schema.
  const submit = (event: FormEvent<HTMLFormElement>) =>
    form.handleSubmit(() => save(form.getValues()))(event);

  return (
    <form noValidate onSubmit={submit}>
      <FieldGroup>
        {oneTimeLines.map(({ name }, index) => (
          <FormTextField
            key={name}
            control={form.control}
            name={`oneTime.${index}.amount`}
            label={`${name} (one time, USD)`}
            inputMode="decimal"
          />
        ))}
        {monthlyLines.map(({ name }, index) => (
          <FormTextField
            key={name}
            control={form.control}
            name={`monthly.${index}.amount`}
            label={`${name} (a month, USD)`}
            inputMode="decimal"
          />
        ))}
        <FormFooter
          formError={formError}
          isPending={isPending}
          submitLabel="Confirm price"
          pendingLabel="Saving…"
        />
      </FieldGroup>
    </form>
  );
};

type AgreementPricesDialogProps = Omit<AgreementPricesFormProps, "onSaved"> & {
  clientName: string;
};

export const AgreementPricesDialog = ({
  clientName,
  ...form
}: AgreementPricesDialogProps) => {
  const [open, setOpen] = useState(false);

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button variant="outline">Set final price</Button>
      </DialogTrigger>
      <DialogContent className="max-h-[90dvh] overflow-y-auto sm:max-w-xl">
        <DialogHeader>
          <DialogTitle className="font-heading text-xl">
            Set the final price
          </DialogTitle>
          <DialogDescription>
            These prices go into {clientName}&apos;s agreement and are good for
            30 days. They can&apos;t change once it&apos;s signed.
          </DialogDescription>
        </DialogHeader>
        <AgreementPricesForm {...form} onSaved={() => setOpen(false)} />
      </DialogContent>
    </Dialog>
  );
};
