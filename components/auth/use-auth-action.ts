"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { authErrorMessage } from "@/lib/auth/auth-error-message";
import { resolveRedirectPath } from "@/lib/auth/redirect-path";

// `next` is read when sign-in succeeds rather than during render, so the auth
// pages stay static (useSearchParams would opt them out of prerendering).
const readRedirectPath = () =>
  resolveRedirectPath(new URLSearchParams(window.location.search).get("next"));

export type AuthMethod = "email" | "google";

// Maps the page the client was headed to onto where this method lands them.
type DestinationFor = (redirectPath: string) => string;

const followRedirectPath: DestinationFor = (redirectPath) => redirectPath;

/**
 * Runs a sign-in method, then follows `?next=` (or lands on the portal),
 * through `destinationFor` when the method lands somewhere else first.
 */
export const useAuthAction = () => {
  const router = useRouter();
  const [formError, setFormError] = useState<string>();
  // Pending lasts as long as the transition: the sign-in and the navigation
  // it starts. Next keeps visited pages alive and restores their state, so a
  // flag set by hand would bring the form back disabled after signing out.
  const [isPending, startTransition] = useTransition();
  // Which button started it, so only that one shows the spinner. Read only
  // while pending, so a restored page never shows a stale one.
  const [lastMethod, setLastMethod] = useState<AuthMethod>();

  const run = (
    method: AuthMethod,
    authenticate: () => Promise<void>,
    destinationFor: DestinationFor = followRedirectPath,
  ) => {
    setFormError(undefined);
    setLastMethod(method);
    startTransition(async () => {
      try {
        await authenticate();
        router.replace(destinationFor(readRedirectPath()));
        router.refresh();
      } catch (error) {
        setFormError(authErrorMessage(error));
      }
    });
  };

  return {
    run,
    formError,
    pendingMethod: isPending ? lastMethod : undefined,
  };
};
