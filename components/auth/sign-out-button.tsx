"use client";

import { ArrowRightStartOnRectangleIcon } from "@heroicons/react/24/outline";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { useCloseSidebar } from "@/components/app-shell/use-app-sidebar";
import { Button } from "@/components/ui/button";
import { endSession } from "@/lib/auth/browser-session";
import { routes } from "@/lib/routes";

export const SignOutButton = () => {
  const router = useRouter();
  // A transition, not a flag set by hand: Next restores the portal's state
  // when the client signs in again, and the button must not come back stuck.
  const [isPending, startTransition] = useTransition();
  const [error, setError] = useState<string>();
  const closeSidebar = useCloseSidebar();

  const signOut = () => {
    setError(undefined);
    startTransition(async () => {
      try {
        await endSession();
        // Like a nav link, leaving closes the mobile drawer, which Next would
        // otherwise restore open on the client's next visit.
        closeSidebar();
        router.replace(routes.signIn);
        router.refresh();
      } catch {
        setError("We couldn't sign you out. Please try again.");
      }
    });
  };

  return (
    <div className="flex flex-col gap-2">
      <Button
        variant="outline"
        size="sm"
        disabled={isPending}
        onClick={signOut}
      >
        <ArrowRightStartOnRectangleIcon aria-hidden className="size-4" />
        {isPending ? "Signing out…" : "Sign out"}
      </Button>
      {error && (
        <p role="alert" className="text-sm text-destructive">
          {error}
        </p>
      )}
    </div>
  );
};
