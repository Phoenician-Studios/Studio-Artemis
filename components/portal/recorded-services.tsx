import { ActiveBadge, ServiceCard } from "@/components/portal/service-card";
import { recordedByStudioLabel } from "@/lib/content/manual-payments";
import { recordedPlanStatusLabel } from "@/lib/content/request-history";
import { serviceIcons } from "@/lib/content/service-icons";
import { formatMoney } from "@/lib/format/currency";
import { formatLongDate } from "@/lib/format/date";
import { siteConfig } from "@/lib/site-config";
import type { SubscriptionRequest } from "@/lib/types/models";

type RecordedServicesProps = {
  // Running plans the client pays outside Stripe, so only the studio can end
  // them.
  plans: readonly SubscriptionRequest[];
};

export const RecordedServices = ({ plans }: RecordedServicesProps) => {
  if (plans.length === 0) return null;
  return (
    <ul
      aria-label="Services you pay outside this portal"
      className="flex flex-col gap-3.5"
    >
      {plans.map((plan) => (
        <ServiceCard
          key={plan.id}
          icon={serviceIcons.custom}
          name={plan.planName}
          badge={<ActiveBadge>{recordedPlanStatusLabel(plan)}</ActiveBadge>}
          description={`${recordedByStudioLabel}, since ${formatLongDate(plan.paidAt ?? plan.createdAt)}.`}
          schedule={`To cancel it, email ${siteConfig.email}.`}
          price={`${formatMoney(plan.monthlyAmount, plan.currency)}/mo`}
        />
      ))}
    </ul>
  );
};
