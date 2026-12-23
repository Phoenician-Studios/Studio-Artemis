"use client";

import { PriceBuilder } from "@/components/pricing/price-builder";
import { PriceSummary } from "@/components/pricing/price-summary";
import { StartingPointCards } from "@/components/pricing/starting-point-cards";
import { usePricePlanner } from "@/components/pricing/use-price-planner";

type PricePlannerProps = {
  /** Fills the cards so they stand out from the section behind them. */
  cardClassName: "bg-background" | "bg-card";
};

/** The three starting points and the calculator, which share one selection. */
export const PricePlanner = ({ cardClassName }: PricePlannerProps) => {
  const planner = usePricePlanner();

  return (
    <div className="flex flex-col gap-14 lg:gap-18">
      <StartingPointCards
        selected={planner.selection.start}
        onSelect={planner.start}
        cardClassName={cardClassName}
      />
      <div className="flex flex-col gap-7">
        <div className="flex max-w-[740px] flex-col gap-3">
          <h3 className="font-heading text-[32px] leading-[1.1] font-bold tracking-[-0.02em] sm:text-[44px]">
            Build your own price
          </h3>
          <p className="text-lg text-muted-foreground">
            Pick a starting point, then add or remove anything. The price
            updates as you go. You can add extras after launch too, and stop an
            optional monthly one whenever you like.
          </p>
        </div>
        <div className="grid items-start gap-7 lg:grid-cols-[1.81fr_1fr]">
          <PriceBuilder planner={planner} className={cardClassName} />
          <PriceSummary
            planner={planner}
            className="lg:sticky lg:top-[calc(var(--site-header-height)+1rem)]"
          />
        </div>
      </div>
    </div>
  );
};
