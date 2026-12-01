"use client";

import {
  useEffect,
  useRef,
  useSyncExternalStore,
  type FormEvent,
  type Ref,
} from "react";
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

const subscribeToNothing = () => () => {};

// False while hydrating the server's markup, true from then on.
const useIsHydrated = () =>
  useSyncExternalStore(
    subscribeToNothing,
    () => true,
    () => false,
  );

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

type IntakeWizardFormProps = IntakeWizardProps & { keepsDraft: boolean };

const IntakeWizardForm = ({
  submit,
  bookingUrl,
  keepsDraft,
}: IntakeWizardFormProps) => {
  const wizard = useIntakeWizard({ submit, keepsDraft });
  useLeaveGuard(wizard.isDirty);
  const headingRef = useFocusOnChange(
    wizard.isSubmitted ? "submitted" : wizard.step,
  );

  if (wizard.isSubmitted) {
    return <IntakeSuccess headingRef={headingRef} bookingUrl={bookingUrl} />;
  }

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    wizard.goNext();
  };

  return (
    <form noValidate onSubmit={handleSubmit} className="flex flex-col gap-8">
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

// The server renders an empty form. Once hydrated, a fresh form mounts with
// any draft from this tab, so the restored answers never cause a mismatch.
export const IntakeWizard = (props: IntakeWizardProps) => {
  const isHydrated = useIsHydrated();
  return (
    <IntakeWizardForm
      key={isHydrated ? "hydrated" : "server"}
      keepsDraft={isHydrated}
      {...props}
    />
  );
};
