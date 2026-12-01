import Link from "next/link";
import type { ComponentProps } from "react";
import { TableRow } from "@/components/ui/table";
import { cn } from "@/lib/utils";

/** A table row that a `RowLink` inside it makes clickable end to end. */
export const LinkedRow = ({
  className,
  ...props
}: ComponentProps<typeof TableRow>) => (
  <TableRow className={cn("relative", className)} {...props} />
);

/**
 * The row's main link. Its pseudo-element stretches over the whole
 * `LinkedRow`, so a tap anywhere on the row follows it, which matters on
 * phones where the name is a small target. Keep other interactive elements
 * out of the row: they would sit under the stretched link.
 */
export const RowLink = ({
  className,
  ...props
}: ComponentProps<typeof Link>) => (
  <Link
    className={cn(
      "font-semibold text-foreground outline-none after:absolute after:inset-0 hover:text-primary focus-visible:after:ring-2 focus-visible:after:ring-ring focus-visible:after:ring-inset",
      className,
    )}
    {...props}
  />
);
