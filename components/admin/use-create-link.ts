"use client";

import { useState, useTransition } from "react";
import { useMountedRef } from "@/components/shared/use-mounted-ref";
import type { ActionResult } from "@/lib/types/action-result";

export type CreateCheckoutLink<Input> = (
  form: Input,
) => Promise<ActionResult<{ url: string }>>;

// Runs a link-creating server action for a dialog's form and reports the
// URL, or the server's message, back to it.
export const useCreateLink = <Input>(
  onCreate: CreateCheckoutLink<Input>,
  onCreated: (url: string) => void,
) => {
  const [isPending, startTransition] = useTransition();
  const [formError, setFormError] = useState<string>();
  const isMounted = useMountedRef();

  // The server parses the raw input with the same schema, so it gets the
  // values as typed rather than the client's parsed cents.
  const createLink = (values: Input) => {
    setFormError(undefined);
    startTransition(async () => {
      const result = await onCreate(values);
      if (!isMounted.current) return;
      if (result.status === "error") {
        setFormError(result.message);
        return;
      }
      onCreated(result.url);
    });
  };

  return { isPending, formError, createLink };
};
