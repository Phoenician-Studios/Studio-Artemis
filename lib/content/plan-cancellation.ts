import { subscriptionNameOf } from "@/lib/content/plan-offers";
import { formatDate } from "@/lib/format/date";
import { siteConfig } from "@/lib/site-config";
import type { Subscription } from "@/lib/types/models";
import { isSubscriptionRunning } from "@/lib/validation/subscription";

// What the client is told before they cancel a plan.
export type PlanCancellation = {
  planName: string;
  // The plan runs until the period the client has paid for ends.
  endsOn: string;
  warnings: readonly string[];
};

// From the Terms: a pay-monthly website stays the studio's unless the
// client pays out the term.
const websiteWarning =
  "Your website goes offline. If you cancel before your 12th payment, you can pay the remaining months to keep the site; otherwise it stays with us.";

export const planCancellationFor = (plan: Subscription): PlanCancellation => {
  const planName = subscriptionNameOf(plan);
  const endsOn = formatDate(plan.currentPeriodEnd);
  const warnings = [
    `On ${endsOn}, the services ${planName} covers stop. ${siteConfig.name} will no longer provide, host or maintain anything under this plan.`,
    ...(plan.plan === "website_monthly" ? [websiteWarning] : []),
    isSubscriptionRunning(plan.status)
      ? "Your plan stays active until then, and you won't be charged again."
      : "No new charges are made, but any invoice already due still needs paying.",
  ];
  return { planName, endsOn, warnings };
};

// Set once the client cancels, or from the start on a fixed-term plan.
export const scheduledEndText = ({
  cancelAt,
}: Pick<Subscription, "cancelAt">): string | undefined =>
  cancelAt && `Ends ${formatDate(cancelAt)}`;
