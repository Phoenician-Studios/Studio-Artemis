import { BillingActionButton } from "@/components/billing/billing-action-button";
import { Badge } from "@/components/ui/badge";
import type { PlanOffer } from "@/lib/content/plan-offers";
import type { ActionResult } from "@/lib/types/action-result";
import type { SubscriptionPlan } from "@/lib/types/models";

export type PlanOption = PlanOffer & {
  checkout: () => Promise<ActionResult>;
};

type PlanOptionsProps = {
  plans: readonly PlanOption[];
  // Billing refuses a second subscription to a plan, so these aren't offered.
  subscribedPlanIds?: readonly SubscriptionPlan[];
};

export const PlanOptions = ({
  plans,
  subscribedPlanIds = [],
}: PlanOptionsProps) => (
  <section aria-labelledby="plans-heading" className="flex flex-col gap-4">
    <h2 id="plans-heading" className="font-heading text-xl font-bold">
      Monthly plans
    </h2>
    <ul className="grid gap-4 md:grid-cols-3">
      {plans.map(({ id, name, description, price, checkout }) => (
        <li
          key={id}
          className="flex flex-col gap-4 rounded-2xl border border-input bg-card p-6"
        >
          <div className="flex flex-1 flex-col gap-2">
            <h3 className="font-heading text-lg font-bold">{name}</h3>
            <p className="font-heading text-primary">{price}</p>
            <p className="text-muted-foreground">{description}</p>
          </div>
          {subscribedPlanIds.includes(id) ? (
            <Badge variant="outline" className="h-12 w-full text-sm">
              Current plan
            </Badge>
          ) : (
            <BillingActionButton action={checkout}>
              <span className="sr-only">Subscribe to {name}</span>
              <span aria-hidden>Subscribe</span>
            </BillingActionButton>
          )}
        </li>
      ))}
    </ul>
  </section>
);
