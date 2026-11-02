import { cn } from "@/lib/utils";

type SelectableCardProps = {
  title: string;
  description: string;
  selected: boolean;
  onToggle: () => void;
};

export const SelectableCard = ({
  title,
  description,
  selected,
  onToggle,
}: SelectableCardProps) => (
  <button
    type="button"
    aria-pressed={selected}
    onClick={onToggle}
    className={cn(
      "flex cursor-pointer flex-col gap-1.5 rounded-2xl border-2 bg-card p-5 text-left transition-colors outline-none hover:border-input focus-visible:ring-3 focus-visible:ring-ring/50 sm:min-h-30 sm:p-6",
      selected && "border-primary hover:border-primary",
    )}
  >
    <span className="font-heading text-xl font-bold">{title}</span>
    <span className="text-[15px] text-muted-foreground">{description}</span>
  </button>
);
