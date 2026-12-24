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
import {
  accountEmailSchema,
  type AccountEmail,
  type AccountEmailInput,
} from "@/lib/validation/admin";

export type LinkAccount = (values: AccountEmailInput) => Promise<ActionResult>;

type LinkAccountFormProps = { onLink: LinkAccount; onLinked: () => void };

const LinkAccountForm = ({ onLink, onLinked }: LinkAccountFormProps) => {
  const { isPending, formError, save } = useSaveAction(onLink, onLinked);
  const form = useForm<AccountEmailInput, unknown, AccountEmail>({
    resolver: zodResolver(accountEmailSchema),
    defaultValues: { email: "" },
  });

  const submit = (event: FormEvent<HTMLFormElement>) =>
    form.handleSubmit(() => save(form.getValues()))(event);

  return (
    <form noValidate onSubmit={submit}>
      <FieldGroup>
        <FormTextField
          control={form.control}
          name="email"
          label="The account's email"
          type="email"
        />
        <FormFooter
          formError={formError}
          isPending={isPending}
          submitLabel="Link request"
          pendingLabel="Linking…"
        />
      </FieldGroup>
    </form>
  );
};

type LinkAccountDialogProps = { clientName: string; onLink: LinkAccount };

/** For a guest who signed up with another address than they wrote from. */
export const LinkAccountDialog = ({
  clientName,
  onLink,
}: LinkAccountDialogProps) => {
  const [open, setOpen] = useState(false);

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button variant="outline">Link to an account</Button>
      </DialogTrigger>
      <DialogContent className="sm:max-w-xl">
        <DialogHeader>
          <DialogTitle className="font-heading text-xl">
            Link to an account
          </DialogTitle>
          <DialogDescription>
            This request links by itself when {clientName} signs up with the
            email they wrote from. Use this if they signed up with another one.
            That account will see the request, its price and its payments, and
            this can&apos;t be undone here.
          </DialogDescription>
        </DialogHeader>
        <LinkAccountForm onLink={onLink} onLinked={() => setOpen(false)} />
      </DialogContent>
    </Dialog>
  );
};
