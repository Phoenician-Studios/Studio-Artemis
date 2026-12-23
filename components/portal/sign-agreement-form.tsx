"use client";

import { useId, useState, useTransition, type FormEvent } from "react";
import { PendingLabel } from "@/components/shared/pending-label";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import {
  Field,
  FieldDescription,
  FieldGroup,
  FieldLabel,
} from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import type { ActionResult } from "@/lib/types/action-result";
import type { SignAgreementInput } from "@/lib/types/models";
import { signAgreementSchema } from "@/lib/validation/agreement";

export type SignAgreement = (
  values: SignAgreementInput,
) => Promise<ActionResult>;

type SignAgreementFormProps = {
  /** The exact wording shown, so a changed one can't be signed unread. */
  version: string;
  onSign: SignAgreement;
};

const connectionMessage =
  "We couldn't save your signature. Check your connection and try again.";

const signSafely = async (
  onSign: SignAgreement,
  values: SignAgreementInput,
): Promise<ActionResult> => {
  try {
    return await onSign(values);
  } catch {
    return { status: "error", message: connectionMessage };
  }
};

export const SignAgreementForm = ({
  version,
  onSign,
}: SignAgreementFormProps) => {
  const nameId = useId();
  const agreeId = useId();
  const [name, setName] = useState("");
  const [agreed, setAgreed] = useState(false);
  const [error, setError] = useState<string>();
  const [isPending, startTransition] = useTransition();

  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const parsed = signAgreementSchema.safeParse({ name, agreed, version });
    if (!parsed.success) {
      setError(parsed.error.issues[0]?.message);
      return;
    }
    setError(undefined);
    startTransition(async () => {
      const result = await signSafely(onSign, parsed.data);
      if (result.status === "error") setError(result.message);
    });
  };

  return (
    <form noValidate onSubmit={submit} aria-label="Sign the agreement">
      <FieldGroup>
        <Field>
          <FieldLabel htmlFor={nameId}>Type your full name to sign</FieldLabel>
          <Input
            id={nameId}
            value={name}
            onChange={(event) => setName(event.target.value)}
            autoComplete="name"
            className="max-w-md"
          />
          <FieldDescription>
            We save your name, the date and time, and the exact wording above.
          </FieldDescription>
        </Field>
        <Field orientation="horizontal">
          <Checkbox
            id={agreeId}
            checked={agreed}
            onCheckedChange={(state) => setAgreed(state === true)}
          />
          <FieldLabel htmlFor={agreeId}>
            I have read this agreement and agree to sign it electronically.
          </FieldLabel>
        </Field>
        {error && (
          <p role="alert" className="text-sm text-destructive">
            {error}
          </p>
        )}
        <Button
          type="submit"
          disabled={isPending}
          aria-busy={isPending}
          className="self-start"
        >
          <PendingLabel isPending={isPending} pendingText="Signing…">
            Sign agreement
          </PendingLabel>
        </Button>
      </FieldGroup>
    </form>
  );
};
