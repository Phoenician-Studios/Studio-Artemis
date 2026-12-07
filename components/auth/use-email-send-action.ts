"use client";

import { useState, useTransition } from "react";
import { authErrorMessage } from "@/lib/auth/auth-error-message";

/** Runs a form's "email me a link" request and tracks its outcome. */
export const useEmailSendAction = <Input>(
  sendEmail: (input: Input) => Promise<void>,
) => {
  const [isPending, startTransition] = useTransition();
  const [isSent, setIsSent] = useState(false);
  const [error, setError] = useState<string>();

  const send = (input: Input) => {
    setError(undefined);
    setIsSent(false);
    startTransition(async () => {
      try {
        await sendEmail(input);
        setIsSent(true);
      } catch (sendError) {
        setError(authErrorMessage(sendError));
      }
    });
  };

  return { send, isPending, isSent, error };
};
