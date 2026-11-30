"use client";

import { useRouter } from "next/navigation";
import { useEffect } from "react";

// Stripe's webhook usually lands within a few seconds of Checkout returning.
const refreshIntervalMs = 2000;
const maxRefreshes = 15;

// Rendered while a request the client just paid is still waiting on its
// webhook. Each refresh re-reads it on the server; once it is settled the
// page stops rendering this, which ends the polling.
export const RefreshWhileSettling = () => {
  const router = useRouter();

  useEffect(() => {
    let refreshes = 0;
    const interval = setInterval(() => {
      refreshes += 1;
      router.refresh();
      if (refreshes >= maxRefreshes) clearInterval(interval);
    }, refreshIntervalMs);
    return () => clearInterval(interval);
  }, [router]);

  return null;
};
