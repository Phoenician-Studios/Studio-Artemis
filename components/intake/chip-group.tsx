import { type KeyboardEvent, useId, useRef } from "react";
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

const stepByArrowKey = {
  ArrowRight: 1,
  ArrowDown: 1,
  ArrowLeft: -1,
  ArrowUp: -1,
} as const;

type ArrowKey = keyof typeof stepByArrowKey;

const isArrowKey = (key: string): key is ArrowKey => key in stepByArrowKey;

/**
 * A single-choice question as a row of chips, with radio group semantics:
 * one tab stop, and the arrow keys move both focus and the choice.
 */
export const ChipGroup = <Id extends string>({
  label,
  options,
  value,
  onChange,
  error,
}: ChipGroupProps<Id>) => {
  const labelId = useId();
  const errorId = useId();
  const chipRefs = useRef<(HTMLButtonElement | null)[]>([]);
  const checkedIndex = options.findIndex((option) => option.id === value);
  const tabStopIndex = Math.max(checkedIndex, 0);

  const handleKeyDown = (event: KeyboardEvent, index: number) => {
    if (!isArrowKey(event.key)) return;
    event.preventDefault();
    const step = stepByArrowKey[event.key];
    const nextIndex = (index + step + options.length) % options.length;
    const next = options[nextIndex];
    if (!next) return;
    onChange(next.id);
    chipRefs.current[nextIndex]?.focus();
  };

  return (
    <div
      data-invalid={error ? true : undefined}
      className="flex flex-col gap-3"
    >
      <h2 id={labelId} className="text-base font-semibold">
        {label}
      </h2>
      <div
        role="radiogroup"
        aria-labelledby={labelId}
        aria-describedby={error ? errorId : undefined}
        className="flex flex-wrap gap-3"
      >
        {options.map((option, index) => {
          const isChecked = index === checkedIndex;
          return (
            <button
              key={option.id}
              ref={(chip) => {
                chipRefs.current[index] = chip;
              }}
              type="button"
              role="radio"
              aria-checked={isChecked}
              tabIndex={index === tabStopIndex ? 0 : -1}
              onClick={() => onChange(option.id)}
              onKeyDown={(event) => handleKeyDown(event, index)}
              className={cn(
                "min-h-12 cursor-pointer rounded-full border border-control-border bg-card px-5 py-3 text-[15px] transition-colors outline-none hover:bg-secondary focus-visible:ring-3 focus-visible:ring-ring/50",
                isChecked &&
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
