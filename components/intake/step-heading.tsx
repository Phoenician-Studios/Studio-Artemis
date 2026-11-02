import type { ComponentProps } from "react";
import { cn } from "@/lib/utils";

// Focusable so the wizard can move focus here when the step changes.
export const StepHeading = ({ className, ...props }: ComponentProps<"h1">) => (
  <h1
    tabIndex={-1}
    className={cn(
      "font-heading text-[34px] leading-[1.1] font-bold outline-none sm:text-[44px]",
      className,
    )}
    {...props}
  />
);
