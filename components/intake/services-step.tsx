import { useId, type Ref } from "react";
import { FieldError } from "@/components/intake/field-error";
import { SelectableCard } from "@/components/intake/selectable-card";
import { StepHeading } from "@/components/intake/step-heading";
import { serviceOptions } from "@/lib/content/project-request-options";
import type { ServiceId } from "@/lib/types/models";

type ServicesStepProps = {
  headingRef?: Ref<HTMLHeadingElement>;
  selected: readonly ServiceId[];
  error?: string;
  onToggle: (service: ServiceId) => void;
};

export const ServicesStep = ({
  headingRef,
  selected,
  error,
  onToggle,
}: ServicesStepProps) => {
  const errorId = useId();

  return (
    <div className="flex flex-col gap-6">
      <StepHeading ref={headingRef}>What would help your business?</StepHeading>
      <p className="text-muted-foreground">
        Pick everything you need. Not sure? Pick your best guess and we will
        sort it out on the call.
      </p>
      <div
        role="group"
        aria-label="Services"
        aria-describedby={error ? errorId : undefined}
        data-invalid={error ? true : undefined}
        className="grid grid-cols-[repeat(auto-fit,minmax(min(300px,100%),1fr))] gap-4"
      >
        {serviceOptions.map((service) => (
          <SelectableCard
            key={service.id}
            title={service.label}
            description={service.description}
            selected={selected.includes(service.id)}
            onToggle={() => onToggle(service.id)}
          />
        ))}
      </div>
      <FieldError id={errorId} message={error} />
    </div>
  );
};
