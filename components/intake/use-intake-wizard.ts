"use client";

import {
  useCallback,
  useEffect,
  useState,
  useSyncExternalStore,
  useTransition,
} from "react";
import { z } from "zod";
import {
  clearIntakeDraft,
  readIntakeDraft,
  saveIntakeDraft,
  type IntakeDraft,
} from "@/components/intake/intake-draft";
import { submissionFailedMessage } from "@/lib/content/project-request-messages";
import { requestedPriceParam } from "@/lib/pricing/price-links";
import {
  decodePriceSelection,
  type PriceSelection,
} from "@/lib/pricing/price-selection";
import { requestedServicesParam } from "@/lib/routes";
import type { ActionResult } from "@/lib/types/action-result";
import type { BudgetId, ServiceId, TimelineId } from "@/lib/types/models";
import {
  budgetTimelineStepSchema,
  contactStepSchema,
  parseRequestedServices,
  servicesStepSchema,
} from "@/lib/validation/project-request";

export const intakeSteps = ["services", "plan", "contact"] as const;

export type IntakeStep = (typeof intakeSteps)[number];

export type IntakeValues = {
  services: ServiceId[];
  budget?: BudgetId;
  timeline?: TimelineId;
  name: string;
  email: string;
  company: string;
  website: string;
  problem: string;
  honeypot: string;
  priceSelection?: PriceSelection;
};

export type IntakeTextField = keyof Pick<
  IntakeValues,
  "name" | "email" | "company" | "website" | "problem" | "honeypot"
>;

export type IntakeErrors = Partial<Record<keyof IntakeValues, string>>;

type UseIntakeWizardOptions = {
  submit: (values: IntakeValues) => Promise<ActionResult>;
};

const stepSchemas = {
  services: servicesStepSchema,
  plan: budgetTimelineStepSchema,
  contact: contactStepSchema,
} satisfies Record<IntakeStep, z.ZodObject>;

const initialValues: IntakeValues = {
  services: [],
  name: "",
  email: "",
  company: "",
  website: "",
  problem: "",
  honeypot: "",
};

// Keeps the first message per field, which is the one worth showing.
const firstMessagePerField = (issues: readonly z.core.$ZodIssue[]) => {
  const errors: Record<string, string> = {};
  for (const { path, message } of issues) {
    errors[String(path[0])] ??= message;
  }
  return errors;
};

const validateStep = (step: IntakeStep, values: IntakeValues): IntakeErrors => {
  const result = stepSchemas[step].safeParse(values);
  return result.success ? {} : firstMessagePerField(result.error.issues);
};

const withoutField = (errors: IntakeErrors, field: keyof IntakeValues) =>
  Object.fromEntries(Object.entries(errors).filter(([key]) => key !== field));

const hasErrors = (errors: IntakeErrors) => Object.keys(errors).length > 0;

const toggled = <Item>(items: readonly Item[], item: Item) =>
  items.includes(item)
    ? items.filter((existing) => existing !== item)
    : [...items, item];

// Listed field by field so the honeypot can never end up in storage.
const draftOf = (
  stepIndex: number,
  {
    services,
    budget,
    timeline,
    name,
    email,
    company,
    website,
    problem,
    priceSelection,
  }: IntakeValues,
): IntakeDraft => ({
  stepIndex,
  values: {
    services,
    budget,
    timeline,
    name,
    email,
    company,
    website,
    problem,
    priceSelection,
  },
});

const hasAnswers = ({ values }: IntakeDraft) =>
  Object.values(values).some((answer) =>
    Array.isArray(answer) ? answer.length > 0 : Boolean(answer),
  );

const lastStepIndex = intakeSteps.length - 1;

const subscribeToNothing = () => () => {};

// False while hydrating the server's markup, true from then on.
const useIsHydrated = () =>
  useSyncExternalStore(
    subscribeToNothing,
    () => true,
    () => false,
  );

// Read from the address bar, not `useSearchParams`, so the page stays
// prerendered with the form in its HTML.
const readRequest = () => {
  const params = new URLSearchParams(window.location.search);
  return {
    services: parseRequestedServices(params.get(requestedServicesParam)),
    priceSelection: decodePriceSelection(params.get(requestedPriceParam)),
  };
};

// Once applied, the picks live in the draft. Left in the URL, they would undo
// the visitor's changes on every reload.
const forgetRequest = () => {
  const url = new URL(window.location.href);
  if (!url.searchParams.has(requestedServicesParam)) return;
  url.searchParams.delete(requestedServicesParam);
  url.searchParams.delete(requestedPriceParam);
  window.history.replaceState(window.history.state, "", url);
};

// A dropped connection must not throw away everything the visitor typed.
const submitSafely = async (
  submit: UseIntakeWizardOptions["submit"],
  values: IntakeValues,
): Promise<ActionResult> => {
  try {
    return await submit(values);
  } catch {
    return { status: "error", message: submissionFailedMessage };
  }
};

export const useIntakeWizard = ({ submit }: UseIntakeWizardOptions) => {
  const [stepIndex, setStepIndex] = useState(0);
  const [values, setValues] = useState(initialValues);
  const [errors, setErrors] = useState<IntakeErrors>({});
  // A counter, not a flag, so a second blocked attempt with the same errors
  // still tells the form to move focus again.
  const [blockedAttempts, setBlockedAttempts] = useState(0);
  const [submitError, setSubmitError] = useState<string>();
  const [isSubmitted, setIsSubmitted] = useState(false);
  const [isSubmitting, startSubmitting] = useTransition();

  const step = intakeSteps[stepIndex];
  const isLastStep = stepIndex === lastStepIndex;
  const isDirty =
    !isSubmitted && (stepIndex > 0 || hasAnswers(draftOf(stepIndex, values)));

  const isHydrated = useIsHydrated();
  const [hasRestoredDraft, setHasRestoredDraft] = useState(false);

  // Restores once, right after hydration, by adjusting state during render.
  // The server has no storage, so reading it any earlier would render
  // different markup. Updating in place (not remounting) keeps a click React
  // replayed during hydration.
  if (isHydrated && !hasRestoredDraft) {
    setHasRestoredDraft(true);
    const draft = readIntakeDraft();
    if (draft) {
      setValues((current) => ({ ...current, ...draft.values }));
      setStepIndex(Math.min(draft.stepIndex, lastStepIndex));
    }
  }

  // In an effect because Next.js updates the address after the first render
  // when the visitor arrives through a link. Waits for the draft, so fresh
  // picks beat its services, and opens the step that shows them.
  useEffect(() => {
    if (!hasRestoredDraft) return;
    const request = readRequest();
    forgetRequest();
    if (request.services.length === 0) return;
    // eslint-disable-next-line react-hooks/set-state-in-effect -- the address is only right after the commit
    setValues((current) => ({ ...current, ...request }));
    setStepIndex(0);
  }, [hasRestoredDraft]);

  // Waits for the restore so the empty hydration render cannot wipe a draft.
  useEffect(() => {
    if (!hasRestoredDraft) return;
    if (isDirty) saveIntakeDraft(draftOf(stepIndex, values));
    else clearIntakeDraft();
  }, [hasRestoredDraft, isDirty, stepIndex, values]);

  const updateValue = useCallback(
    <Field extends keyof IntakeValues>(
      field: Field,
      update: (current: IntakeValues[Field]) => IntakeValues[Field],
    ) => {
      setValues((current) => ({ ...current, [field]: update(current[field]) }));
      setErrors((current) => withoutField(current, field));
    },
    [],
  );

  const toggleService = useCallback(
    (service: ServiceId) => {
      updateValue("services", (services) => toggled(services, service));
      // The calculator's price only holds for the services it was made of.
      updateValue("priceSelection", () => undefined);
    },
    [updateValue],
  );

  const selectBudget = useCallback(
    (budget: BudgetId) => updateValue("budget", () => budget),
    [updateValue],
  );

  const selectTimeline = useCallback(
    (timeline: TimelineId) => updateValue("timeline", () => timeline),
    [updateValue],
  );

  const setField = useCallback(
    (field: IntakeTextField, value: string) => updateValue(field, () => value),
    [updateValue],
  );

  const goBack = () => setStepIndex((index) => Math.max(0, index - 1));

  const sendRequest = () =>
    startSubmitting(async () => {
      setSubmitError(undefined);
      const result = await submitSafely(submit, values);
      if (result.status === "success") setIsSubmitted(true);
      else setSubmitError(result.message);
    });

  const goNext = () => {
    const stepErrors = validateStep(step, values);
    setErrors(stepErrors);
    if (hasErrors(stepErrors)) {
      setBlockedAttempts((count) => count + 1);
      return;
    }

    if (isLastStep) sendRequest();
    else setStepIndex((index) => index + 1);
  };

  return {
    step,
    stepNumber: stepIndex + 1,
    isLastStep,
    isDirty,
    values,
    errors,
    blockedAttempts,
    submitError,
    isSubmitting,
    isSubmitted,
    toggleService,
    selectBudget,
    selectTimeline,
    setField,
    goBack,
    goNext,
  };
};

export type IntakeWizard = ReturnType<typeof useIntakeWizard>;
