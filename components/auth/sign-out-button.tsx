"use client";

import { ArrowRightStartOnRectangleIcon } from "@heroicons/react/24/outline";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { endSession } from "@/lib/auth/browser-session";
import { routes } from "@/lib/routes";

export const SignOutButton = () => {
  const router = useRouter();
  const [isPending, setIsPending] = useState(false);
  const [error, setError] = useState<string>();

  const signOut = async () => {
    setError(undefined);
    setIsPending(true);
    try {
      await endSession();
      router.replace(routes.signIn);
      router.refresh();
    } catch {
      setError("We couldn't sign you out. Please try again.");
      setIsPending(false);
    }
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
