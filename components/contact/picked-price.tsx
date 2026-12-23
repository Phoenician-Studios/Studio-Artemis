import { TextLink } from "@/components/marketing/text-link";
import { describeEstimateTotal, estimatePrice } from "@/lib/pricing/estimate";
import type { PriceSelection } from "@/lib/pricing/price-selection";
import { calculatorHref } from "@/lib/routes";

/** What the visitor picked in the calculator, shown before they send it. */
export const PickedPrice = ({ selection }: { selection: PriceSelection }) => {
  const { oneTimeLines, monthlyLines } = estimatePrice(selection);
  const picks = [...oneTimeLines, ...monthlyLines].map(({ name }) => name);

  return (
    <section
      aria-label="Your price"
      className="flex flex-col gap-1.5 rounded-md border border-border bg-secondary p-4 leading-normal"
    >
      <strong className="text-lg">{describeEstimateTotal(selection)}</strong>
      <p className="text-[15px] text-muted-foreground">{picks.join(", ")}</p>
      <TextLink href={calculatorHref} className="text-[15px]">
        Back to the calculator
      </TextLink>
    </section>
  );
};
