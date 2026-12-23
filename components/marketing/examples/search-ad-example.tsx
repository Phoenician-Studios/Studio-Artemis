import {
  MagnifyingGlassIcon,
  MapPinIcon,
  PhoneIcon,
} from "@heroicons/react/24/outline";
import {
  type ExampleProps,
  exampleBusiness,
} from "@/components/marketing/examples/example-business";
import { ExampleChip } from "@/components/marketing/examples/example-chip";
import { ExampleFrame } from "@/components/marketing/examples/example-frame";

export const SearchAdExample = ({ className }: ExampleProps) => (
  <ExampleFrame title="A search ad" className={className}>
    <p className="flex items-center gap-2.5 rounded-full border border-input px-4 py-2.5 text-[15px]">
      <MagnifyingGlassIcon
        aria-hidden="true"
        className="size-[18px] shrink-0 text-subtle-foreground"
      />
      plumber near me
    </p>
    <div className="flex flex-col gap-1.5">
      <p className="text-[13px] font-semibold">Sponsored</p>
      <p className="font-heading text-xl leading-tight font-bold text-primary">
        Plumber in Jacksonville. Call Juniper Hollow.
      </p>
      <p className="text-[15px] leading-normal text-prose-foreground">
        Water heaters, leaks and clogged drains. Tell us what is going on and we
        will give you a price before we start.
      </p>
    </div>
    <div className="flex flex-wrap gap-2">
      <ExampleChip icon={PhoneIcon}>{exampleBusiness.phone}</ExampleChip>
      <ExampleChip icon={MapPinIcon}>Directions</ExampleChip>
    </div>
  </ExampleFrame>
);
