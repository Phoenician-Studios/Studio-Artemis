import { Card } from "@/components/ui/card";
import type { PricingAddOn } from "@/lib/content/pricing";

type PricingAddOnCardProps = {
  addOn: PricingAddOn;
};

export const PricingAddOnCard = ({
  addOn: { title, description },
}: PricingAddOnCardProps) => (
  <Card className="gap-2 rounded-lg bg-transparent p-6 sm:p-7">
    <h3 className="font-heading text-xl font-bold">{title}</h3>
    <p className="text-muted-foreground">{description}</p>
  </Card>
);
