import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

type WizardNavProps = {
  canGoBack: boolean;
  nextLabel: string;
  isBusy?: boolean;
  onBack: () => void;
};

export const WizardNav = ({
  canGoBack,
  nextLabel,
  isBusy = false,
  onBack,
}: WizardNavProps) => (
  <div className="flex justify-between gap-4 border-t pt-6">
    {/* Invisible, not removed, so Continue stays pinned to the right. */}
    <Button
      type="button"
      variant="outline"
      className={cn(
        "h-auto px-7 py-3.5 text-[17px] font-normal",
        !canGoBack && "invisible",
      )}
      aria-hidden={!canGoBack}
      tabIndex={canGoBack ? undefined : -1}
      disabled={isBusy}
      onClick={onBack}
    >
      Back
    </Button>
    {/* Submits the surrounding form, so Enter in a field also continues. */}
    <Button
      type="submit"
      className="h-auto px-8 py-3.5 text-[17px]"
      disabled={isBusy}
    >
      {nextLabel}
    </Button>
  </div>
);
