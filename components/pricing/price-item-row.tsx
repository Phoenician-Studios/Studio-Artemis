import { CheckIcon, PlusIcon, XMarkIcon } from "@heroicons/react/24/outline";
import { pickButtonClassName } from "@/components/pricing/pick-button-class-name";
import { InfoTooltip } from "@/components/shared/info-tooltip";
import { Button } from "@/components/ui/button";
import type { PriceItem } from "@/lib/content/price-list";
import type { PriceItemState } from "@/lib/pricing/estimate";
import { cn } from "@/lib/utils";

const settledLabels: Partial<Record<PriceItemState, string>> = {
  included: "Included",
  "with-every-site": "With every site",
  "in-care-pro": "In Care Pro",
};

const isPriced = (state: PriceItemState) =>
  state !== "included" && state !== "in-care-pro";

type PriceItemRowProps = {
  item: PriceItem;
  price: string;
  state: PriceItemState;
  onAdd?: () => void;
  onRemove?: () => void;
};

export const PriceItemRow = ({
  item: { name, description, info },
  price,
  state,
  onAdd,
  onRemove,
}: PriceItemRowProps) => {
  const settledLabel = settledLabels[state];

  return (
    <li
      className={cn(
        "flex flex-wrap items-center gap-x-3 gap-y-2.5 rounded-md p-4 ring-1 ring-border ring-inset sm:flex-nowrap sm:gap-x-5",
        state === "added" && "bg-primary/10 ring-2 ring-primary",
      )}
    >
      <div className="min-w-0 flex-[1_1_100%] leading-normal sm:flex-1">
        <p className="flex items-center gap-1 font-semibold">
          {name}
          {info && (
            <span className="-my-2">
              <InfoTooltip label={`How ${name} works`}>{info}</InfoTooltip>
            </span>
          )}
        </p>
        <p className="text-[15px] text-muted-foreground">{description}</p>
      </div>
      {isPriced(state) && (
        <strong className="mr-auto whitespace-nowrap sm:mr-0">{price}</strong>
      )}
      {settledLabel && (
        <span className="flex items-center gap-2 text-[15px] font-semibold whitespace-nowrap text-primary">
          <CheckIcon aria-hidden="true" className="size-4.5 stroke-2" />
          {settledLabel}
        </span>
      )}
      {state === "needs-website" && (
        <span className="text-[15px] whitespace-nowrap text-muted-foreground">
          Needs a website
        </span>
      )}
      {state === "available" && (
        <Button
          type="button"
          variant="outline"
          aria-label={`Add ${name}`}
          onClick={onAdd}
          className={cn("ml-auto h-11", pickButtonClassName)}
        >
          <PlusIcon aria-hidden="true" className="size-4 stroke-2" />
          Add
        </Button>
      )}
      {state === "added" && (
        <Button
          type="button"
          aria-label={`Remove ${name}`}
          onClick={onRemove}
          className="ml-auto h-11 px-4"
        >
          <XMarkIcon aria-hidden="true" className="size-4 stroke-2" />
          Remove
        </Button>
      )}
    </li>
  );
};
