import { CheckList } from "@/components/marketing/check-list";
import { pickButtonClassName } from "@/components/pricing/pick-button-class-name";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { type StartingPoint, startingPoints } from "@/lib/content/pricing";
import { formatUsd } from "@/lib/format/currency";
import {
  describeMonthlyTotal,
  estimatePrice,
  startingPointNames,
} from "@/lib/pricing/estimate";
import { installmentCount, installmentPrice } from "@/lib/pricing/installments";
import {
  defaultPriceSelection,
  type StartingPointId,
} from "@/lib/pricing/price-selection";
import { cn } from "@/lib/utils";

type StartingPointCardsProps = {
  selected: StartingPointId;
  onSelect: (id: StartingPointId) => void;
  cardClassName: string;
};

export const StartingPointCards = ({
  selected,
  onSelect,
  cardClassName,
}: StartingPointCardsProps) => (
  <div className="grid gap-5 lg:grid-cols-3">
    {startingPoints.map((startingPoint) => (
      <StartingPointCard
        key={startingPoint.id}
        startingPoint={startingPoint}
        isSelected={startingPoint.id === selected}
        onSelect={() => onSelect(startingPoint.id)}
        className={cardClassName}
      />
    ))}
  </div>
);

type StartingPointCardProps = {
  startingPoint: StartingPoint;
  isSelected: boolean;
  onSelect: () => void;
  className: string;
};

const StartingPointCard = ({
  startingPoint: { id, isFrom, badge, summary, contents, pickLabel },
  isSelected,
  onSelect,
  className,
}: StartingPointCardProps) => {
  const { oneTimeCents, monthlyCents } = estimatePrice({
    ...defaultPriceSelection,
    start: id,
  });

  return (
    <article
      className={cn(
        "flex flex-col gap-4 rounded-lg p-6 ring-1 ring-border sm:p-7.5",
        className,
        isSelected && "ring-2 ring-primary",
      )}
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h3 className="font-heading text-[22px] leading-tight font-bold">
          {startingPointNames[id]}
        </h3>
        {badge && <Badge className="text-[13px] font-semibold">{badge}</Badge>}
      </div>
      <div className="flex flex-col gap-1.5">
        <p className="flex items-baseline gap-2.5 text-[17px] text-muted-foreground">
          {isFrom && "from"}
          <strong className="font-heading text-[52px] leading-none tracking-[-0.02em] text-foreground">
            {formatUsd(oneTimeCents)}
          </strong>
          one time
        </p>
        <p className="font-semibold text-primary">
          {describeMonthlyTotal(monthlyCents)}
        </p>
        <p className="text-base text-muted-foreground">
          or {installmentCount} payments of{" "}
          <strong className="text-foreground">
            {installmentPrice(oneTimeCents)}
          </strong>
        </p>
      </div>
      <p className="text-base text-muted-foreground">{summary}</p>
      <CheckList
        items={contents}
        className="text-base leading-normal text-prose-foreground"
      />
      <Button
        type="button"
        variant={isSelected ? "default" : "outline"}
        aria-pressed={isSelected}
        aria-label={
          isSelected ? `Selected: ${startingPointNames[id]}` : undefined
        }
        onClick={onSelect}
        className={cn("mt-auto w-full", !isSelected && pickButtonClassName)}
      >
        {isSelected ? "Selected" : pickLabel}
      </Button>
    </article>
  );
};
