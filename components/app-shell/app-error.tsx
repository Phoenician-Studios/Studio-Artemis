"use client";

import { ExclamationTriangleIcon } from "@heroicons/react/24/outline";
import { useEffect } from "react";
import { EmptyState } from "@/components/portal/empty-state";
import { Button } from "@/components/ui/button";
import { siteConfig } from "@/lib/site-config";

type AppErrorProps = { error: unknown; retry: () => void };

// The error boundary UI for the signed-in areas (portal and admin).
export const AppError = ({ error, retry }: AppErrorProps) => {
  useEffect(() => {
    console.error(error);
  }, [error]);

  return (
    <EmptyState
      icon={ExclamationTriangleIcon}
      title="We couldn't load this page"
      description={`Something went wrong on our side. Try again, or email ${siteConfig.email} if it keeps happening.`}
      action={<Button onClick={retry}>Try again</Button>}
    />
  );
};
