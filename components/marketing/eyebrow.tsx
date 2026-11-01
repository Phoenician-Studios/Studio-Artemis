import type { ComponentProps } from "react";
import { cn } from "@/lib/utils";

/** Small uppercase label that introduces a heading. */
export const Eyebrow = ({ className, ...props }: ComponentProps<"p">) => (
  <p
    className={cn(
      "text-sm tracking-[0.16em] text-primary uppercase",
      className,
    )}
    {...props}
  />
);
