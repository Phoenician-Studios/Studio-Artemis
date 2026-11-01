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

  const signOut = async () => {
    setIsPending(true);
    try {
      await endSession();
      router.replace(routes.signIn);
      router.refresh();
    } finally {
      setIsPending(false);
    }
  };

  return (
    <Button variant="outline" size="sm" disabled={isPending} onClick={signOut}>
      <ArrowRightStartOnRectangleIcon />
      Sign out
    </Button>
  );
};
