import type { ComponentProps } from "react";
import Link from "next/link";
import { cn } from "@/lib/utils";

/** An underlined link inside running text. */
export const TextLink = ({
  className,
  ...props
}: ComponentProps<typeof Link>) => (
  <Link
    className={cn(
      "font-semibold text-primary underline underline-offset-4 hover:text-primary-hover",
      className,
    )}
    {...props}
  />
);
