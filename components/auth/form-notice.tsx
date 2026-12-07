import type { ReactNode } from "react";
import { CheckCircleIcon } from "@heroicons/react/24/outline";

type FormNoticeProps = {
  children: ReactNode;
};

/** Confirms an auth form did what it said, like sending an email. */
export const FormNotice = ({ children }: FormNoticeProps) => (
  <p className="flex items-start gap-2 rounded-xl border border-primary/40 bg-primary/10 px-4 py-3 text-sm text-foreground">
    <CheckCircleIcon className="mt-px size-5 shrink-0 text-primary" />
    {children}
  </p>
);
