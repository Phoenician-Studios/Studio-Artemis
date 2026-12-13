"use client";

import { useState, useTransition } from "react";
import { useMountedRef } from "@/components/shared/use-mounted-ref";
import type { ActionResult } from "@/lib/types/action-result";

// Runs a saving server action for a dialog's form and reports success, or
// the server's message, back to it.
export const useSaveAction = <Input>(
  onSave: (values: Input) => Promise<ActionResult>,
  onSaved: () => void,
) => {
  const [isPending, startTransition] = useTransition();
  const [formError, setFormError] = useState<string>();
  // The dialog may close before the save finishes.
  const isMounted = useMountedRef();

  const save = (values: Input) => {
    setFormError(undefined);
    startTransition(async () => {
      const result = await onSave(values);
      if (!isMounted.current) return;
      if (result.status === "error") {
        setFormError(result.message);
        return;
      }
      onSaved();
    });
  };

  return { isPending, formError, save };
};
