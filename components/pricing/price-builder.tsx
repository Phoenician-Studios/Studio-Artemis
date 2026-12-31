import { MinusIcon, PlusIcon } from "@heroicons/react/24/outline";
import { useRef } from "react";
import { useCornerLift } from "@/components/layout/use-corner-lift";
import { PriceItemRow } from "@/components/pricing/price-item-row";
import { pickButtonClassName } from "@/components/pricing/pick-button-class-name";
import type { PricePlannerState } from "@/components/pricing/use-price-planner";
import { Button } from "@/components/ui/button";
import {
  extraPagePriceCents,
  includedPages,
  maxPages,
  type MonthlyItemId,
  monthlyItemIds,
  monthlyItems,
  type OneTimeItemId,
  oneTimeItemIds,
  oneTimeItems,
} from "@/lib/content/price-list";
import { formatUsd } from "@/lib/format/currency";
import {
  describeMonthlyTotal,
  estimatePrice,
  hasWebsite,
  monthlyPrice,
  oneTimePrice,
  priceItemState,
  startingPointNames,
} from "@/lib/pricing/estimate";
import { startingPointIds } from "@/lib/pricing/price-selection";
import { cn } from "@/lib/utils";

const listHeadingClassName = "font-heading text-xl font-bold";

const monthlyItemPrice = (id: MonthlyItemId) => {
  const { priceCents, setupCents } = monthlyItems[id];
  const price = monthlyPrice(priceCents);
  return setupCents === undefined
    ? price
    : `${formatUsd(setupCents)} setup, ${price}`;
};

type PriceBuilderProps = {
  planner: PricePlannerState;
  className?: string;
};

export const PriceBuilder = ({ planner, className }: PriceBuilderProps) => {
  const { selection } = planner;

  const oneTimeRow = (id: OneTimeItemId) => (
    <PriceItemRow
      key={id}
      item={oneTimeItems[id]}
      price={oneTimePrice(oneTimeItems[id])}
      state={priceItemState(selection, oneTimeItems[id])}
      onAdd={() => planner.add(id)}
      onRemove={() => planner.remove(id)}
    />
  );

  const monthlyRow = (id: MonthlyItemId) => (
    <PriceItemRow
      key={id}
      item={monthlyItems[id]}
      price={monthlyItemPrice(id)}
      state={priceItemState(selection, monthlyItems[id])}
      onAdd={id === "hosting" ? undefined : () => planner.add(id)}
      onRemove={id === "hosting" ? undefined : () => planner.remove(id)}
    />
  );

  return (
    <div
      className={cn(
        "flex flex-col gap-7 rounded-lg border border-border p-3.5 sm:p-8",
        className,
      )}
    >
      <div
        role="group"
        aria-label="Starting point"
        className="grid gap-2 sm:grid-cols-3"
      >
        {startingPointIds.map((id) => {
          const isSelected = id === selection.start;

          return (
            <Button
              key={id}
              type="button"
              variant={isSelected ? "default" : "outline"}
              aria-pressed={isSelected}
              onClick={() => planner.start(id)}
              className={cn("px-3", !isSelected && pickButtonClassName)}
            >
              {startingPointNames[id]}
            </Button>
          );
        })}
      </div>
      <PageStepper planner={planner} />
      <div className="flex flex-col gap-3">
        <h4 className={listHeadingClassName}>Pay once</h4>
        <ul className="flex flex-col gap-2">
          {oneTimeItemIds.map(oneTimeRow)}
        </ul>
      </div>
      <div className="flex flex-col gap-3">
        <h4 className={listHeadingClassName}>Pay monthly</h4>
        <ul className="flex flex-col gap-2">
          {monthlyItemIds.map(monthlyRow)}
        </ul>
      </div>
      <PriceBar planner={planner} />
    </div>
  );
};

const stepButtonClassName = "size-11 border-primary text-primary";

const PageStepper = ({ planner }: { planner: PricePlannerState }) => {
  const { selection, extraPages, changePages } = planner;

  return (
    <div
      role="group"
      aria-label="Website pages"
      className={cn(
        "flex flex-wrap items-center justify-between gap-x-5 gap-y-3 rounded-md border border-border p-4",
        extraPages > 0 && "bg-primary/10",
      )}
    >
      <div className="leading-normal">
        <p className="font-semibold">Website pages</p>
        <p className="text-[15px] text-muted-foreground">
          {includedPages} are included. Extra pages are{" "}
          {formatUsd(extraPagePriceCents)} each.
        </p>
      </div>
      {hasWebsite(selection) ? (
        <div className="flex flex-1 items-center justify-end gap-4.5">
          <strong className="mr-auto sm:mr-0">
            {extraPages > 0
              ? `+${formatUsd(extraPages * extraPagePriceCents)}`
              : "Included"}
          </strong>
          <Button
            type="button"
            variant="outline"
            size="icon"
            aria-label="One page fewer"
            disabled={selection.pages <= includedPages}
            onClick={() => changePages(-1)}
            className={stepButtonClassName}
          >
            <MinusIcon aria-hidden="true" />
          </Button>
          <output className="min-w-6 text-center font-heading text-2xl font-bold tabular-nums">
            {selection.pages}
          </output>
          <Button
            type="button"
            variant="outline"
            size="icon"
            aria-label="One page more"
            disabled={selection.pages >= maxPages}
            onClick={() => changePages(1)}
            className={stepButtonClassName}
          >
            <PlusIcon aria-hidden="true" />
          </Button>
        </div>
      ) : (
        <p className="text-[15px] text-muted-foreground">Needs a website</p>
      )}
    </div>
  );
};

/**
 * Keeps the total in view on small screens, where the summary is far below.
 * Hidden from screen readers because the summary announces the same total.
 */
const PriceBar = ({
  planner: { selection },
}: {
  planner: PricePlannerState;
}) => {
  const barWithGapRef = useRef<HTMLSpanElement>(null);
  useCornerLift(barWithGapRef);
  const { oneTimeCents, monthlyCents } = estimatePrice(selection);

  return (
    <div
      aria-hidden="true"
      data-theme="dark"
      className="sticky bottom-3 flex items-center justify-between gap-4 rounded-md border border-border bg-background px-4.5 py-3 text-foreground shadow-lg lg:hidden"
    >
      {/* Reaches past the screen's edge while the bar is held above it. */}
      <span
        ref={barWithGapRef}
        className="pointer-events-none absolute inset-x-0 top-0 -bottom-4"
      />
      <span className="whitespace-nowrap text-muted-foreground">
        Your price
      </span>
      <span className="flex flex-col items-end text-right leading-tight">
        <strong className="font-heading text-2xl">
          {formatUsd(oneTimeCents)}
        </strong>
        <span className="text-sm text-primary">
          {describeMonthlyTotal(monthlyCents)}
        </span>
      </span>
    </div>
  );
};
