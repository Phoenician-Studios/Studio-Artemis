import { Eyebrow } from "@/components/marketing/eyebrow";
import { cn } from "@/lib/utils";

type StepProgressProps = {
  current: number;
  total: number;
};

export const StepProgress = ({ current, total }: StepProgressProps) => (
  <div className="flex flex-col gap-3">
    <Eyebrow>
      Step {current} of {total}
    </Eyebrow>
    <div
      className="grid gap-2"
      style={{ gridTemplateColumns: `repeat(${total}, minmax(0, 1fr))` }}
      aria-hidden="true"
    >
      {Array.from({ length: total }, (_, index) => {
        const isReached = index < current;
        return (
          <div
            key={index}
            data-slot="step-bar"
            data-reached={isReached}
            className={cn(
              "h-1 rounded-sm",
              isReached ? "bg-primary" : "bg-border",
            )}
          />
        );
      })}
    </div>
  </div>
);
