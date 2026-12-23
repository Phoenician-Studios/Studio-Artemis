import { chargedMonthlyPriceOf } from "@/lib/content/plan-offers";
import { formatUsd } from "@/lib/format/currency";
import { formatDate } from "@/lib/format/date";
import type { Subscription } from "@/lib/types/models";
import {
  endingDateOf,
  isSubscriptionEnded,
} from "@/lib/validation/subscription";

type ScheduledEnd = Pick<
  Subscription,
  "status" | "cancelAt" | "hostingFrom" | "hostingAmount"
>;

// Set once the client cancels, or from the start on a fixed-term plan.
export const scheduledEndText = ({
  status,
  cancelAt,
  hostingFrom,
  hostingAmount,
}: ScheduledEnd): string | undefined => {
  if (hostingFrom) {
    const hosting =
      hostingAmount === undefined
        ? "hosting only"
        : `hosting only at ${formatUsd(hostingAmount)}/mo`;
    return `Ends ${formatDate(hostingFrom)}, then ${hosting}`;
  }
  const verb = isSubscriptionEnded(status) ? "Ended" : "Ends";
  return cancelAt && `${verb} ${formatDate(cancelAt)}`;
};

// What the studio has to do on the day a service ends. Nothing here happens
// by itself.
export const studioTaskOnEnd = (plan: Subscription): string | undefined => {
  if (!endingDateOf(plan)) return undefined;
  if (plan.hostingFrom) {
    return "Keep their website online. Stop updates, features and reports.";
  }
  switch (plan.plan) {
    case "website_hosting":
    case "care_essential":
    case "care_pro":
    case "website_monthly":
      return "Take their website offline, unless another plan hosts it.";
    case "ai_assistant":
      return "Turn off their receptionist.";
    case "ads_management":
      return plan.adsAfterEnd === "pause"
        ? "Pause their Google Ads."
        : "Leave their Google Ads running.";
    case "custom":
      return `Stop what this ${chargedMonthlyPriceOf(plan) ?? "monthly"} plan covers.`;
  }
};
