import { PendingLabel } from "@/components/shared/pending-label";
import { Button } from "@/components/ui/button";

type FormFooterProps = {
  formError?: string;
  isPending: boolean;
  submitLabel: string;
  pendingLabel: string;
};

/** A dialog form's server error and submit button. */
export const FormFooter = ({
  formError,
  isPending,
  submitLabel,
  pendingLabel,
}: FormFooterProps) => (
  <>
    {formError && (
      <p role="alert" className="text-sm text-destructive">
        {formError}
      </p>
    )}
    <Button type="submit" disabled={isPending} className="self-start">
      <PendingLabel isPending={isPending} pendingText={pendingLabel}>
        {submitLabel}
      </PendingLabel>
    </Button>
  </>
);
