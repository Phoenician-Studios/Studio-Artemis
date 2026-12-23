import { XMarkIcon } from "@heroicons/react/24/outline";
import Link from "next/link";
import { useId } from "react";
import type { PricePlannerState } from "@/components/pricing/use-price-planner";
import { Button } from "@/components/ui/button";
import { oneTimeItems } from "@/lib/content/price-list";
import { formatUsd } from "@/lib/format/currency";
import {
  describeMonthlyTotal,
  estimatePrice,
  hasWebsite,
  type PriceLine,
  priceItemState,
  type RemovablePart,
  servicesInPrice,
} from "@/lib/pricing/estimate";
import { packageOffer } from "@/lib/pricing/package-offer";
import { pricedRequestHref } from "@/lib/pricing/price-links";
import { cn } from "@/lib/utils";

type PriceSummaryProps = {
  planner: PricePlannerState;
  className?: string;
};

export const PriceSummary = ({ planner, className }: PriceSummaryProps) => {
  const headingId = useId();
  const { selection } = planner;
  const { oneTimeCents, monthlyCents, oneTimeLines, monthlyLines } =
    estimatePrice(selection);
  const offer = packageOffer(selection);

  return (
    <aside
      aria-labelledby={headingId}
      data-theme="dark"
      className={cn(
        "flex flex-col gap-6 rounded-lg border border-border bg-background p-6 text-foreground sm:p-8",
        className,
      )}
    >
      <div className="flex flex-col gap-3">
        <h4 id={headingId} className="font-heading text-xl font-bold">
          Your price
        </h4>
        <div role="status" className="flex flex-col gap-2">
          <p className="flex items-baseline gap-2.5 text-[17px] text-muted-foreground">
            <strong className="font-heading text-[56px] leading-none tracking-[-0.02em] text-foreground">
              {formatUsd(oneTimeCents)}
            </strong>
            one time
          </p>
          <p className="text-lg font-semibold text-primary">
            {describeMonthlyTotal(monthlyCents)}
          </p>
        </div>
      </div>
      <ul className="hidden lg:block">
        {[...oneTimeLines, ...monthlyLines].map((line) => (
          <PriceSummaryLine
            key={line.name}
            line={line}
            onRemove={planner.remove}
          />
        ))}
      </ul>
      <div className="flex flex-col items-start gap-2 rounded-md border border-input bg-card p-4 text-[15px] leading-normal text-prose-foreground">
        <p>{offer.message}</p>
        {offer.isWorthSwitching && (
          <Button
            type="button"
            variant="link"
            onClick={() => planner.start("package")}
            className="h-11 px-0"
          >
            Switch to the package
          </Button>
        )}
      </div>
      <PriceExclusions planner={planner} />
      <div className="flex flex-col items-center gap-3">
        <Button asChild size="lg" className="w-full">
          <Link href={pricedRequestHref(selection)}>
            Get this price in writing
          </Link>
        </Button>
        <Button
          type="button"
          variant="link"
          onClick={planner.reset}
          className="text-muted-foreground underline"
        >
          Start over
        </Button>
      </div>
    </aside>
  );
};

type PriceSummaryLineProps = {
  line: PriceLine;
  onRemove: (part: RemovablePart) => void;
};

const PriceSummaryLine = ({
  line: { name, amount, removes },
  onRemove,
}: PriceSummaryLineProps) => (
  <li className="flex min-h-11 items-center gap-2 border-t border-border">
    <span className="flex-1">{name}</span>
    <strong>{amount}</strong>
    {removes && (
      <Button
        type="button"
        variant="ghost"
        size="icon"
        aria-label={`Remove ${name}`}
        onClick={() => onRemove(removes)}
        className="-mr-2.5 text-muted-foreground"
      >
        <XMarkIcon aria-hidden="true" className="size-4 stroke-2" />
      </Button>
    )}
  </li>
);

/** What the visitor pays to others, or that isn't settled yet. */
const PriceExclusions = ({
  planner: { selection },
}: {
  planner: PricePlannerState;
}) => {
  const onlinePayments = oneTimeItems["online-payments"];

  return (
    <div className="flex flex-col gap-2 text-[15px] leading-normal text-muted-foreground empty:hidden">
      {hasWebsite(selection) && (
        <p>
          <strong className="text-foreground">Plus your domain name.</strong>{" "}
          The price depends on the name you choose, usually $12 to $25 a year.
        </p>
      )}
      {servicesInPrice(selection).includes("google-ads") && (
        <p>
          <strong className="text-foreground">Plus your ad budget.</strong> You
          set it and pay Google directly.
        </p>
      )}
      {priceItemState(selection, onlinePayments) === "added" && (
        <p>
          <strong className="text-foreground">
            Online payments starts at {formatUsd(onlinePayments.priceCents)}.
          </strong>{" "}
          We confirm the exact price with you.
        </p>
      )}
    </div>
  );
};
