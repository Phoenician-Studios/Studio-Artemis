import {
  chargedMonthlyAmountOf,
  chargedMonthlyPriceOf,
  planOfferFor,
  subscriptionNameOf,
} from "@/lib/content/plan-offers";
import { catalogPlans } from "@/lib/stripe/catalog";
import { formatUsd } from "@/lib/format/currency";
import { formatLongDate } from "@/lib/format/date";
import { siteConfig } from "@/lib/site-config";
import type { Subscription, SubscriptionPlan } from "@/lib/types/models";
import {
  endingDateOf,
  isSubscriptionRunning,
  otherHostingPlanOf,
  type CancellationChoice,
} from "@/lib/validation/subscription";

// Which wording and icon a plan gets. Retired hosting plans read like today's.
export type ServiceKind =
  "hosting" | "care" | "receptionist" | "ads" | "website" | "custom";

const serviceKinds: Record<SubscriptionPlan, ServiceKind> = {
  website_hosting: "hosting",
  care_essential: "hosting",
  care_pro: "care",
  ai_assistant: "receptionist",
  ads_management: "ads",
  website_monthly: "website",
  custom: "custom",
};

export const serviceKindOf = ({ plan }: Pick<Subscription, "plan">) =>
  serviceKinds[plan];

export const serviceDescriptionOf = ({ plan }: Subscription): string =>
  plan === "custom"
    ? `Set up for you by ${siteConfig.name}.`
    : planOfferFor(plan).description;

export type ServiceChange =
  { kind: "canceled"; choice: CancellationChoice } | { kind: "restored" };

const withoutEnding = (plan: Subscription): Subscription => ({
  ...plan,
  cancelAt: undefined,
  canceledByClient: undefined,
  adsAfterEnd: undefined,
  hostingFrom: undefined,
  hostingAmount: undefined,
});

// How a plan reads once Stripe has accepted a change, until the webhook
// stores it.
export const withServiceChange = (
  plan: Subscription,
  change: ServiceChange,
  plans: readonly Subscription[],
): Subscription => {
  const restored = withoutEnding(plan);
  if (change.kind === "restored") return restored;
  const { choice } = change;
  if (choice === "keep_hosting" && !otherHostingPlanOf(plan, plans)) {
    return {
      ...restored,
      hostingFrom: plan.currentPeriodEnd,
      hostingAmount: catalogPlans.website_hosting.monthlyAmount,
    };
  }
  return {
    ...restored,
    cancelAt: plan.currentPeriodEnd,
    canceledByClient: true,
    ...(choice === "pause_ads" && { adsAfterEnd: "pause" as const }),
    ...(choice === "leave_ads_running" && { adsAfterEnd: "run" as const }),
  };
};

const endingWebsiteText = (
  plan: Subscription,
  end: string,
  plans: readonly Subscription[],
): string => {
  const otherHosting = otherHostingPlanOf(plan, plans);
  if (otherHosting) {
    return `Works until ${end}. Your website stays online with ${subscriptionNameOf(otherHosting)}.`;
  }
  if (plan.hostingFrom) {
    const price =
      plan.hostingAmount === undefined
        ? ""
        : ` for ${formatUsd(plan.hostingAmount)} a month`;
    return `Works until ${end}. Your website then stays online${price}.`;
  }
  return serviceKindOf(plan) === "care"
    ? `Works until ${end}. Your website goes offline that day.`
    : `Your website goes offline on ${end}.`;
};

const endingText = (
  plan: Subscription,
  end: string,
  plans: readonly Subscription[],
): string => {
  switch (serviceKindOf(plan)) {
    case "hosting":
    case "care":
    case "website":
      return endingWebsiteText(plan, end, plans);
    case "receptionist":
      return `Answers calls until ${end}. Turn off call forwarding by then.`;
    case "ads":
      return plan.adsAfterEnd === "pause"
        ? `Works until ${end}. We pause your ads that day.`
        : `Works until ${end}. Your ads keep running, and Google keeps charging you.`;
    case "custom":
      return `Works until ${end}.`;
  }
};

// The line under a service: when it is next paid, or how it ends.
export const serviceScheduleText = (
  plan: Subscription,
  plans: readonly Subscription[],
): string => {
  const endsOn = endingDateOf(plan);
  if (endsOn) return endingText(plan, formatLongDate(endsOn), plans);
  if (plan.status === "paused") return "Paused. You are not being charged.";
  if (!isSubscriptionRunning(plan.status)) {
    return "A payment is due. You can pay it on the Billing page.";
  }
  const nextPayment = `Next payment ${formatLongDate(plan.currentPeriodEnd)}`;
  return plan.cancelAt
    ? `${nextPayment}. Ends ${formatLongDate(plan.cancelAt)}.`
    : nextPayment;
};

export const servicePriceOf = chargedMonthlyPriceOf;

type MonthlyTotal = {
  amount: string;
  period: string;
  next?: string;
};

const sumOf = (amounts: readonly number[]) =>
  amounts.reduce((total, amount) => total + amount, 0);

const earliest = (dates: readonly Date[]): Date | undefined =>
  dates.length === 0
    ? undefined
    : new Date(Math.min(...dates.map((date) => date.getTime())));

const amountAfter = (plan: Subscription, day: string): number => {
  const endsOn = endingDateOf(plan);
  if (!endsOn || formatLongDate(endsOn) !== day) {
    return chargedMonthlyAmountOf(plan) ?? 0;
  }
  return plan.hostingAmount ?? 0;
};

// Services may renew on different days, so the total names the first change
// and what is paid each month from then. A paused one isn't charged.
export const monthlyTotalOf = (
  services: readonly Subscription[],
): MonthlyTotal => {
  const plans = services.filter(({ status }) => status !== "paused");
  const amount = formatUsd(
    sumOf(plans.map((plan) => chargedMonthlyAmountOf(plan) ?? 0)),
  );
  const firstEnd = earliest(plans.flatMap((plan) => endingDateOf(plan) ?? []));
  if (!firstEnd) {
    const nextPayment = earliest(
      plans
        .filter(({ status }) => isSubscriptionRunning(status))
        .map(({ currentPeriodEnd }) => currentPeriodEnd),
    );
    return {
      amount,
      period: "a month",
      ...(nextPayment && {
        next: `Next payment ${formatLongDate(nextPayment)}`,
      }),
    };
  }
  const day = formatLongDate(firstEnd);
  const later = sumOf(plans.map((plan) => amountAfter(plan, day)));
  return {
    amount,
    period: `a month until ${day}`,
    next:
      later === 0
        ? "Then nothing more to pay"
        : `Then ${formatUsd(later)} a month`,
  };
};

export const serviceChangeNote = (
  plan: Subscription,
  { kind }: ServiceChange,
): string => {
  const name = subscriptionNameOf(plan);
  const day = formatLongDate(plan.currentPeriodEnd);
  if (kind === "restored") {
    return `${name} is no longer canceled. It renews on ${day}.`;
  }
  return plan.plan === "website_monthly"
    ? `${name} is canceled. It ends on ${day}.`
    : `${name} is canceled. You can undo this until ${day}.`;
};
