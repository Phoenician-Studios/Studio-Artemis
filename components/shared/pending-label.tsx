import type { ReactNode } from "react";
import { Spinner } from "@/components/ui/spinner";

type PendingLabelProps = {
  isPending: boolean;
  // What the button says while its action runs, like "Signing in…".
  pendingText: string;
  children: ReactNode;
};

// The button's own text says what's happening, so the spinner stays hidden
// from screen readers instead of announcing a second "Loading".
export const PendingLabel = ({
  isPending,
  pendingText,
  children,
}: PendingLabelProps) =>
  isPending ? (
    <>
      <Spinner aria-hidden="true" />
      {pendingText}
    </>
  ) : (
    children
  );
