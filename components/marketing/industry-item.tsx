import type { Industry } from "@/lib/content/industries";

type IndustryItemProps = {
  industry: Industry;
};

export const IndustryItem = ({
  industry: { name, examples, icon: Icon },
}: IndustryItemProps) => (
  <li className="flex gap-4">
    <span className="flex size-11 shrink-0 items-center justify-center rounded-full border border-border bg-card">
      <Icon aria-hidden="true" className="size-5 text-primary" />
    </span>
    <div className="flex flex-col gap-1">
      <h3 className="font-heading text-lg font-bold">{name}</h3>
      <p className="text-[15px] text-muted-foreground">{examples}</p>
    </div>
  </li>
);
