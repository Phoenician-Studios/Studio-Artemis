import type { ReactNode } from "react";
import { ExclamationCircleIcon } from "@heroicons/react/24/outline";

type FormAlertProps = {
  children: ReactNode;
};

/** The one error slot at the top of an auth form. */
export const FormAlert = ({ children }: FormAlertProps) => (
  <p
    role="alert"
    className="flex items-start gap-2 rounded-xl border border-destructive/40 bg-destructive/10 px-4 py-3 text-sm text-destructive"
  >
    <ExclamationCircleIcon className="mt-px size-5 shrink-0" />
    {children}
  </p>
);
