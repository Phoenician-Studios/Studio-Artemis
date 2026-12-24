import { CalendarIcon, CheckIcon } from "@heroicons/react/24/outline";
import Link from "next/link";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { packageParts } from "@/lib/content/pricing";
import { formatUsd } from "@/lib/format/currency";
import { describeMonthlyTotal, estimatePrice } from "@/lib/pricing/estimate";
import { installmentCount, installmentPrice } from "@/lib/pricing/installments";
import { pricedRequestHref } from "@/lib/pricing/price-links";
import { defaultPriceSelection } from "@/lib/pricing/price-selection";

const { oneTimeCents, monthlyCents } = estimatePrice(defaultPriceSelection);

type CompletePackageCardProps = {
  /** One level below the heading above the card. */
  headingLevel: "h2" | "h3";
};

/** The featured offer, on Night Ink in both themes. */
export const CompletePackageCard = ({
  headingLevel: Heading,
}: CompletePackageCardProps) => (
  <article
    data-theme="dark"
    className="grid items-center gap-9 rounded-lg border border-border bg-background p-6 text-foreground sm:p-13 lg:grid-cols-2 lg:gap-15"
  >
    <div className="flex flex-col items-start gap-5">
      <Badge className="h-auto px-3.5 py-1 text-sm font-semibold">
        Everything to get found
      </Badge>
      <Heading className="font-heading text-[34px] leading-[1.1] font-bold tracking-[-0.01em] sm:text-[44px]">
        Complete package
      </Heading>
      <div className="flex flex-col gap-2">
        <strong className="font-heading text-[64px] leading-none tracking-[-0.03em] sm:text-[80px]">
          {formatUsd(oneTimeCents)}
        </strong>
        <p className="text-muted-foreground">
          one time, {describeMonthlyTotal(monthlyCents)}
        </p>
        <p className="mt-2 flex gap-2.5 text-lg leading-normal font-semibold text-primary">
          <CalendarIcon
            aria-hidden="true"
            className="mt-0.5 size-5.5 shrink-0"
          />
          <span>
            {`or ${installmentCount} monthly payments of ${installmentPrice(oneTimeCents)}, no interest`}
          </span>
        </p>
      </div>
      <p className="text-lg text-muted-foreground">
        Your Google Business Profile, website, analytics and Google Ads, set up
        together so they work as one.
      </p>
      <Button asChild size="lg" className="w-full sm:w-auto">
        <Link href={pricedRequestHref(defaultPriceSelection)}>
          Get the complete package
        </Link>
      </Button>
    </div>
    <ul>
      {packageParts.map(({ title, description }) => (
        <li
          key={title}
          className="flex gap-3.5 border-t border-border py-4 leading-normal"
        >
          <CheckIcon
            aria-hidden="true"
            className="mt-0.5 size-5 shrink-0 stroke-2 text-primary"
          />
          <div>
            <strong className="text-lg">{title}</strong>
            <p className="text-base text-muted-foreground">{description}</p>
          </div>
        </li>
      ))}
    </ul>
  </article>
);
