import type { ComponentProps } from "react";
import { cn } from "@/lib/utils";

/** Centers page content at the design's 1200px content width with 24px gutters. */
export const Container = ({ className, ...props }: ComponentProps<"div">) => (
  <div
    className={cn("mx-auto w-full max-w-[1248px] px-6", className)}
    {...props}
  />
);
