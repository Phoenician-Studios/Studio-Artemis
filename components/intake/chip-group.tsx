import { useId } from "react";
import { FieldError } from "@/components/intake/field-error";
import type { ProjectOption } from "@/lib/content/project-request-options";
import { cn } from "@/lib/utils";

type ChipGroupProps<Id extends string> = {
  label: string;
  options: readonly ProjectOption<Id>[];
  value: Id | undefined;
  onChange: (id: Id) => void;
  error?: string;
};

export const ChipGroup = <Id extends string>({
  label,
  options,
  value,
  onChange,
  error,
}: ChipGroupProps<Id>) => {
  const labelId = useId();
  const errorId = useId();

  return (
    <div
      role="group"
      aria-labelledby={labelId}
      aria-describedby={error ? errorId : undefined}
      data-invalid={error ? true : undefined}
      className="flex flex-col gap-3"
    >
      <h2 id={labelId} className="text-base font-semibold">
        {label}
      </h2>
      <div className="flex flex-wrap gap-3">
        {options.map((option) => {
          const isSelected = option.id === value;
          return (
            <button
              key={option.id}
              type="button"
              aria-pressed={isSelected}
              onClick={() => onChange(option.id)}
              className={cn(
                "min-h-12 cursor-pointer rounded-full border border-control-border bg-card px-5 py-3 text-[15px] transition-colors outline-none hover:bg-secondary focus-visible:ring-3 focus-visible:ring-ring/50",
                isSelected &&
                  "bg-primary text-primary-foreground hover:bg-primary-hover",
              )}
            >
              {option.label}
            </button>
          );
        })}
      </div>
      <FieldError id={errorId} message={error} />
    </div>
  );
};
