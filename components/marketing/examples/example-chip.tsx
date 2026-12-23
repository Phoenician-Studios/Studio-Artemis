import type { ReactNode } from "react";
import type { IconComponent } from "@/lib/content/types";
import { cn } from "@/lib/utils";

type ExampleChipProps = {
  icon: IconComponent;
  isPrimary?: boolean;
  children: ReactNode;
};

/** Looks like a button inside an example, but does nothing. */
export const ExampleChip = ({
  icon: Icon,
  isPrimary = false,
  children,
}: ExampleChipProps) => (
  <span
    className={cn(
      "inline-flex items-center gap-1.5 rounded-full border border-border px-3.5 py-1.5 text-sm font-semibold whitespace-nowrap",
      isPrimary && "border-primary bg-primary text-primary-foreground",
    )}
  >
    <Icon aria-hidden="true" className="size-4 shrink-0" />
    {children}
  </span>
);
