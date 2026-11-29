"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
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
  // Pending lasts as long as the transition: the sign-in and the navigation
  // it starts. Next keeps visited pages alive and restores their state, so a
  // flag set by hand would bring the form back disabled after signing out.
  const [isPending, startTransition] = useTransition();

  const run = (authenticate: () => Promise<void>) => {
    setFormError(undefined);
    startTransition(async () => {
      try {
        await authenticate();
        router.replace(readRedirectPath());
        router.refresh();
      } catch (error) {
        setFormError(authErrorMessage(error));
      }
    });
  };

  return { run, formError, isPending };
};
