import type { ReactNode } from "react";

/** Stands in for an admin list that has nothing to show yet. */
export const AdminEmptyMessage = ({ children }: { children: ReactNode }) => (
  <p className="rounded-2xl border border-dashed border-input bg-card px-6 py-12 text-center text-muted-foreground sm:py-16">
    {children}
  </p>
);
