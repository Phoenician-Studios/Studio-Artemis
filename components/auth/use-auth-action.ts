"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { authErrorMessage } from "@/lib/auth/auth-error-message";
import { resolveRedirectPath } from "@/lib/auth/redirect-path";

// `next` is read when sign-in succeeds rather than during render, so the auth
// pages stay static (useSearchParams would opt them out of prerendering).
const readRedirectPath = () =>
  resolveRedirectPath(new URLSearchParams(window.location.search).get("next"));

/** Runs a sign-in method, then follows `?next=` or lands on the portal. */
export const useAuthAction = () => {
  const router = useRouter();
  const [formError, setFormError] = useState<string>();
  const [isPending, setIsPending] = useState(false);

  const run = async (authenticate: () => Promise<void>) => {
    setFormError(undefined);
    setIsPending(true);
    try {
      await authenticate();
      router.replace(readRedirectPath());
      router.refresh();
    } catch (error) {
      setFormError(authErrorMessage(error));
      setIsPending(false);
    }
  };

  return { run, formError, isPending };
};
