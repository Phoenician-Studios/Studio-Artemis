import { ArrowRightIcon } from "@heroicons/react/24/outline";
import Link from "next/link";
import type { ReactNode } from "react";
import { CheckList } from "@/components/marketing/check-list";
import { Card } from "@/components/ui/card";
import type { BusinessService } from "@/lib/content/services";
import { serviceHref } from "@/lib/routes";
import { cn } from "@/lib/utils";

/**
 * `wide` puts the example beside the text and spans both columns; `stacked`
 * puts it below, for two cards side by side.
 */
type ServiceCardLayout = "wide" | "stacked";

type ServiceCardProps = {
  service: BusinessService;
  layout: ServiceCardLayout;
  /** Puts a wide card's example on the left. */
  exampleFirst?: boolean;
  example: ReactNode;
};

export const ServiceCard = ({
  service: { id, title, description, highlights, icon: Icon },
  layout,
  exampleFirst = false,
  example,
}: ServiceCardProps) => (
  <Card
    className={cn(
      "gap-7 rounded-lg p-6 sm:p-9",
      layout === "wide"
        ? "lg:col-span-2 lg:grid lg:grid-cols-2 lg:items-center lg:gap-14"
        : "justify-between",
    )}
  >
    <div className="flex flex-col items-start gap-4.5">
      <h3 className="flex items-center gap-3 font-heading text-[26px] leading-[1.12] font-bold tracking-[-0.01em] sm:text-[30px]">
        <Icon aria-hidden="true" className="size-7 shrink-0 text-primary" />
        {title}
      </h3>
      <p className="text-muted-foreground">{description}</p>
      <CheckList
        items={highlights}
        className="text-base leading-normal text-prose-foreground"
      />
      <Link
        href={serviceHref(id)}
        className="inline-flex min-h-11 items-center gap-2 font-semibold text-primary hover:text-primary-hover"
      >
        <span>
          What we do, step by step
          <span className="sr-only">: {title}</span>
        </span>
        <ArrowRightIcon
          aria-hidden="true"
          className="size-[18px] shrink-0 stroke-2"
        />
      </Link>
    </div>
    <div className={cn("min-w-0", exampleFirst && "lg:order-first")}>
      {example}
    </div>
  </Card>
);
