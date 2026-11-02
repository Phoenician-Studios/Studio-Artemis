import { Card } from "@/components/ui/card";
import type { Service } from "@/lib/content/services";

type ServiceCardProps = {
  service: Service;
};

export const ServiceCard = ({
  service: { title, description, icon: Icon },
}: ServiceCardProps) => (
  <Card className="gap-3 rounded-lg p-6 sm:p-8">
    <Icon aria-hidden="true" className="size-7 text-primary" />
    <h3 className="font-heading text-[22px] font-bold">{title}</h3>
    <p className="text-muted-foreground">{description}</p>
  </Card>
);
