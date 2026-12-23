import {
  CalendarIcon,
  ClockIcon,
  GlobeAltIcon,
  MapPinIcon,
  PhoneIcon,
  TruckIcon,
  UserGroupIcon,
  WrenchIcon,
  WrenchScrewdriverIcon,
} from "@heroicons/react/24/outline";
import { ExampleChip } from "@/components/marketing/examples/example-chip";
import {
  type ExampleProps,
  exampleBusiness,
} from "@/components/marketing/examples/example-business";
import { ExampleFrame } from "@/components/marketing/examples/example-frame";
import type { IconComponent } from "@/lib/content/types";

type IconLabel = { icon: IconComponent; label: string };

const facts: readonly IconLabel[] = [
  { icon: ClockIcon, label: "Open until 6 PM. Closed Sunday." },
  { icon: MapPinIcon, label: "Service area: Jacksonville, Anniston, Oxford" },
  { icon: PhoneIcon, label: exampleBusiness.phone },
];

const listedServices: IconLabel = {
  icon: WrenchScrewdriverIcon,
  label: "Water heaters, drain cleaning, leak repair, repiping",
};

const photos: readonly IconLabel[] = [
  { icon: TruckIcon, label: "Your truck" },
  { icon: WrenchIcon, label: "Your work" },
  { icon: UserGroupIcon, label: "Your team" },
];

export const GoogleProfileExample = ({
  isDetailed = false,
  className,
}: ExampleProps) => (
  <ExampleFrame title="A Google Business Profile" className={className}>
    <div>
      <p className="font-heading text-[22px] leading-tight font-bold">
        {exampleBusiness.name}
      </p>
      <p className="mt-1 text-[15px] text-muted-foreground">
        Plumber · Serves Jacksonville and nearby
      </p>
    </div>
    <div className="flex flex-wrap gap-2">
      <ExampleChip icon={PhoneIcon} isPrimary>
        Call
      </ExampleChip>
      <ExampleChip icon={GlobeAltIcon}>Website</ExampleChip>
      <ExampleChip icon={CalendarIcon}>Book</ExampleChip>
    </div>
    <ul className="flex flex-col gap-2 text-[15px] leading-normal text-prose-foreground">
      {[...facts, ...(isDetailed ? [listedServices] : [])].map(
        ({ icon: Icon, label }) => (
          <li key={label} className="flex items-start gap-2.5">
            <Icon
              aria-hidden="true"
              className="mt-0.5 size-[18px] shrink-0 text-subtle-foreground"
            />
            {label}
          </li>
        ),
      )}
    </ul>
    {isDetailed && (
      <>
        <ul className="grid grid-cols-3 gap-2.5">
          {photos.map(({ icon: Icon, label }) => (
            <li
              key={label}
              className="flex flex-col items-center justify-center gap-1.5 rounded-sm bg-secondary px-2 py-5 text-center text-sm text-muted-foreground"
            >
              <Icon aria-hidden="true" className="size-5" />
              {label}
            </li>
          ))}
        </ul>
        <p className="border-t border-border pt-4 text-[15px] leading-normal text-prose-foreground">
          <strong className="text-foreground">Latest post.</strong> Cold snap
          this week. Here is how to keep your pipes from freezing.
        </p>
      </>
    )}
  </ExampleFrame>
);
