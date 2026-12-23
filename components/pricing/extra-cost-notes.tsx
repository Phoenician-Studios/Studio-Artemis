import { GlobeAltIcon, MegaphoneIcon } from "@heroicons/react/24/outline";
import type { TitledText } from "@/lib/content/pricing";
import type { IconComponent } from "@/lib/content/types";

const notes: readonly (TitledText & { icon: IconComponent })[] = [
  {
    icon: GlobeAltIcon,
    title: "Your domain name costs extra",
    description:
      "The price depends on the name you choose. Most cost $12 to $25 a year, and short or popular names can cost much more. We help you pick one and buy it in your name.",
  },
  {
    icon: MegaphoneIcon,
    title: "You set your own ad budget",
    description:
      "What you spend on ads goes from your card straight to Google. It is separate from our price.",
  },
];

/** What the prices leave out, said up front. */
export const ExtraCostNotes = () => (
  <ul className="grid gap-7 rounded-lg border border-input p-6 sm:p-9 md:grid-cols-2 md:gap-12">
    {notes.map(({ icon: Icon, title, description }) => (
      <li key={title} className="flex gap-4 leading-normal">
        <Icon aria-hidden="true" className="size-6 shrink-0" />
        <div className="flex flex-col gap-1">
          <strong className="text-lg">{title}</strong>
          <p className="text-base text-muted-foreground">{description}</p>
        </div>
      </li>
    ))}
  </ul>
);
