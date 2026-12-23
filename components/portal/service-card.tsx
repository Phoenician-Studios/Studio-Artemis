import type { ReactNode } from "react";
import { Badge } from "@/components/ui/badge";
import type { IconComponent } from "@/lib/content/types";

type ServiceCardProps = {
  icon: IconComponent;
  name: string;
  badge: ReactNode;
  description: string;
  // When it is next paid, or how it ends.
  schedule?: string;
  price?: string;
  action?: ReactNode;
};

/** A calm tint, so a list of running services doesn't shout. */
export const ActiveBadge = ({ children }: { children: ReactNode }) => (
  <Badge className="bg-primary/10 font-semibold text-primary">{children}</Badge>
);

/** One monthly service, as an item of a list. */
export const ServiceCard = ({
  icon: Icon,
  name,
  badge,
  description,
  schedule,
  price,
  action,
}: ServiceCardProps) => (
  <li className="flex flex-col gap-4 rounded-2xl border border-border bg-card p-5 lg:flex-row lg:items-center lg:gap-7 lg:p-6">
    <div className="flex min-w-0 flex-1 items-start gap-4">
      <span className="grid size-11 shrink-0 place-items-center rounded-md bg-primary/10 text-primary">
        <Icon aria-hidden className="size-6" />
      </span>
      <div className="flex min-w-0 flex-col gap-1">
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
          <h2 className="font-heading text-[21px] leading-snug font-bold">
            {name}
          </h2>
          {badge}
        </div>
        <p className="max-w-[560px] text-base leading-6 text-muted-foreground">
          {description}
        </p>
        {schedule && (
          <p className="text-[15px] leading-6 font-medium">{schedule}</p>
        )}
      </div>
    </div>
    {price && (
      <p className="font-heading text-[22px] leading-none font-bold tabular-nums">
        {price}
      </p>
    )}
    {action}
  </li>
);
