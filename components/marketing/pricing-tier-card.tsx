import Link from "next/link";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import type { PricingTier } from "@/lib/content/pricing";
import { routes } from "@/lib/routes";
import { cn } from "@/lib/utils";

type PricingTierCardProps = {
  tier: PricingTier;
};

export const PricingTierCard = ({
  tier: {
    name,
    description,
    price,
    priceQualifier,
    features,
    ctaLabel,
    highlight,
  },
}: PricingTierCardProps) => (
  <Card
    className={cn(
      "gap-[18px] p-7 sm:p-9",
      highlight && "border-2 border-primary",
    )}
  >
    <div className="flex flex-wrap items-center justify-between gap-2">
      <h3 className="font-heading text-2xl font-bold">{name}</h3>
      {highlight && (
        <Badge className="h-auto px-3 py-1 font-semibold">{highlight}</Badge>
      )}
    </div>
    <p className="text-muted-foreground">{description}</p>
    <p className="flex flex-wrap items-baseline gap-x-1.5 font-heading text-[38px] font-bold sm:text-[44px]">
      {price}
      <span className="font-sans text-base font-normal text-muted-foreground">
        {priceQualifier}
      </span>
    </p>
    <ul className="flex list-disc flex-col gap-2 pl-5 text-foreground/90">
      {features.map((feature) => (
        <li key={feature}>{feature}</li>
      ))}
    </ul>
    <Button
      asChild
      variant={highlight ? "default" : "outline"}
      className="mt-auto"
    >
      <Link href={routes.startProject}>{ctaLabel}</Link>
    </Button>
  </Card>
);
