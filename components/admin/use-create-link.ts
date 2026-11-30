"use client";

import { useEffect, useRef, useState, useTransition } from "react";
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
  // The dialog unmounts the form when it closes; a link that finishes after
  // that belongs to a dismissed request and must not reappear on reopening.
  const isMounted = useRef(false);
  useEffect(() => {
    isMounted.current = true;
    return () => {
      isMounted.current = false;
    };
  }, []);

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
