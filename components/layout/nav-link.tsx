import Link from "next/link";
import type { ComponentProps } from "react";
import { cn } from "@/lib/utils";

/** A text link in the main menu. */
export const NavLink = ({
  className,
  ...props
}: ComponentProps<typeof Link>) => (
  <Link
    className={cn(
      "font-medium whitespace-nowrap text-muted-foreground transition-colors hover:text-primary",
      className,
    )}
    {...props}
  />
);
