import { Card } from "@/components/ui/card";
import type { FeatureItem } from "@/lib/content/types";

type FeatureCardProps = {
  feature: FeatureItem;
};

export const FeatureCard = ({
  feature: { title, description, icon: Icon },
}: FeatureCardProps) => (
  <Card className="gap-3 rounded-lg p-6 sm:p-8">
    <Icon aria-hidden="true" className="size-7 text-primary" />
    <h3 className="font-heading text-[22px] font-bold">{title}</h3>
    <p className="text-muted-foreground">{description}</p>
  </Card>
);
