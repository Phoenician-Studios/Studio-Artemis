import { useId } from "react";
import { CheckList } from "@/components/marketing/check-list";
import { includedPages } from "@/lib/content/price-list";
import { websiteContents } from "@/lib/content/pricing";
import { formatUsd } from "@/lib/format/currency";
import { describeMonthlyTotal, estimatePrice } from "@/lib/pricing/estimate";
import { defaultPriceSelection } from "@/lib/pricing/price-selection";

const { oneTimeCents, monthlyCents } = estimatePrice({
  ...defaultPriceSelection,
  start: "website",
});

/** The website on its own: its price, while prices are public, and its parts. */
export const WebsiteOfferCard = ({ showPrices }: { showPrices: boolean }) => {
  const headingId = useId();

  return (
    <section
      aria-labelledby={headingId}
      className="flex flex-col gap-5 rounded-lg border border-border bg-card p-6 sm:p-8"
    >
      <h2
        id={headingId}
        className="font-heading text-[22px] leading-tight font-bold"
      >
        What you get
      </h2>
      {showPrices && (
        <div className="flex flex-col gap-2">
          <strong className="font-heading text-[64px] leading-none tracking-[-0.03em]">
            {formatUsd(oneTimeCents)}
          </strong>
          <p className="text-muted-foreground">
            {`one time for up to ${includedPages} pages, ${describeMonthlyTotal(monthlyCents)}`}
          </p>
        </div>
      )}
      <CheckList
        items={websiteContents}
        className="text-base leading-normal text-prose-foreground"
      />
    </section>
  );
};
