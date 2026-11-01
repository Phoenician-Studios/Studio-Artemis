"use client";

import { useEffect } from "react";
import { PortalError } from "@/components/portal/portal-error";

type PortalErrorBoundaryProps = { error: unknown; retry: () => void };

const PortalErrorBoundary = ({ error, retry }: PortalErrorBoundaryProps) => {
  useEffect(() => {
    console.error(error);
  }, [error]);

  return <PortalError retry={retry} />;
};

export default PortalErrorBoundary;
