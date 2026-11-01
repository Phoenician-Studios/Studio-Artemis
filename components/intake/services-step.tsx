import type { Ref } from "react";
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
}: ServicesStepProps) => (
  <div className="flex flex-col gap-6">
    <StepHeading ref={headingRef}>What are we building?</StepHeading>
    <p className="text-muted-foreground">Pick everything that applies.</p>
    <div className="grid grid-cols-[repeat(auto-fit,minmax(min(300px,100%),1fr))] gap-4">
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
    <FieldError id="services-error" message={error} />
  </div>
);
