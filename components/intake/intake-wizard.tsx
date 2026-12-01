"use client";

import { useEffect, useRef, type FormEvent, type Ref } from "react";
import { ContactStep } from "@/components/intake/contact-step";
import { HoneypotField } from "@/components/intake/honeypot-field";
import { IntakeSuccess } from "@/components/intake/intake-success";
import { PlanStep } from "@/components/intake/plan-step";
import { ServicesStep } from "@/components/intake/services-step";
import { StepProgress } from "@/components/intake/step-progress";
import {
  useIntakeWizard,
  type IntakeValues,
  type IntakeWizard as IntakeWizardState,
} from "@/components/intake/use-intake-wizard";
import { WizardNav } from "@/components/intake/wizard-nav";
import { useLeaveGuard } from "@/components/layout/leave-guard";
import type { ActionResult } from "@/lib/types/action-result";

type IntakeWizardProps = {
  submit: (values: IntakeValues) => Promise<ActionResult>;
  bookingUrl?: string;
};

// Moves focus to the new heading after each step change, so screen readers
// announce it. Comparing keys (not a first-render flag) keeps StrictMode's
// double effect run from stealing focus on page load.
const useFocusOnChange = (key: string) => {
  const headingRef = useRef<HTMLHeadingElement>(null);
  const previousKey = useRef(key);

  useEffect(() => {
    if (previousKey.current === key) return;
    previousKey.current = key;
    headingRef.current?.focus();
  }, [key]);

  return headingRef;
};

// Text fields mark themselves aria-invalid; the option groups carry
// data-invalid, and their first button stands in for the whole group.
const firstInvalidControl = '[aria-invalid="true"], [data-invalid] button';

// After a blocked Continue or Send, takes keyboard and screen reader users
// straight to what needs fixing instead of leaving them on the button.
const useFocusFirstInvalid = (blockedAttempts: number) => {
  const formRef = useRef<HTMLFormElement>(null);

  useEffect(() => {
    if (blockedAttempts === 0) return;
    formRef.current?.querySelector<HTMLElement>(firstInvalidControl)?.focus();
  }, [blockedAttempts]);

  return formRef;
};

const nextLabelFor = ({ isLastStep, isSubmitting }: IntakeWizardState) => {
  if (!isLastStep) return "Continue";
  return isSubmitting ? "Sending…" : "Send request";
};

type CurrentStepProps = {
  wizard: IntakeWizardState;
  headingRef: Ref<HTMLHeadingElement>;
};

const CurrentStep = ({ wizard, headingRef }: CurrentStepProps) => {
  const { step, values, errors } = wizard;

  if (step === "services") {
    return (
      <ServicesStep
        headingRef={headingRef}
        selected={values.services}
        error={errors.services}
        onToggle={wizard.toggleService}
      />
    );
  }

  if (step === "plan") {
    return (
      <PlanStep
        headingRef={headingRef}
        budget={values.budget}
        timeline={values.timeline}
        errors={errors}
        onBudgetChange={wizard.selectBudget}
        onTimelineChange={wizard.selectTimeline}
      />
    );
  }

  return (
    <ContactStep
      headingRef={headingRef}
      values={values}
      errors={errors}
      onFieldChange={wizard.setField}
    />
  );
};

export const IntakeWizard = ({ submit, bookingUrl }: IntakeWizardProps) => {
  const wizard = useIntakeWizard({ submit });
  useLeaveGuard(wizard.isDirty);
  const headingRef = useFocusOnChange(
    wizard.isSubmitted ? "submitted" : wizard.step,
  );
  const formRef = useFocusFirstInvalid(wizard.blockedAttempts);

  if (wizard.isSubmitted) {
    return <IntakeSuccess headingRef={headingRef} bookingUrl={bookingUrl} />;
  }

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    wizard.goNext();
  };

  return (
    <form
      ref={formRef}
      noValidate
      onSubmit={handleSubmit}
      className="flex flex-col gap-8"
    >
      <StepProgress current={wizard.stepNumber} total={wizard.totalSteps} />
      <CurrentStep wizard={wizard} headingRef={headingRef} />
      <HoneypotField
        value={wizard.values.honeypot}
        onChange={(value) => wizard.setField("honeypot", value)}
      />
      {wizard.submitError && (
        <p role="alert" className="text-destructive">
          {wizard.submitError}
        </p>
      )}
      <WizardNav
        canGoBack={wizard.stepNumber > 1}
        nextLabel={nextLabelFor(wizard)}
        isBusy={wizard.isSubmitting}
        onBack={wizard.goBack}
      />
    </form>
  );
};
