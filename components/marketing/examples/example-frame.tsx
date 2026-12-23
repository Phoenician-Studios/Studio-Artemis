import type { ReactNode } from "react";
import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";

type ExampleFrameProps = {
  title: string;
  /** Says the content is made up, so nobody reads it as a real client's. */
  badge?: string;
  className?: string;
  children: ReactNode;
};

/** A framed, made-up illustration of what a service looks like. */
export const ExampleFrame = ({
  title,
  badge = "Example",
  className,
  children,
}: ExampleFrameProps) => (
  <figure
    className={cn(
      "flex flex-col gap-4.5 rounded-lg border border-border bg-background p-5 sm:p-6",
      className,
    )}
  >
    <figcaption className="flex flex-wrap items-center justify-between gap-3 text-sm font-semibold text-muted-foreground">
      {title}
      <ExampleBadge>{badge}</ExampleBadge>
    </figcaption>
    {children}
  </figure>
);

export const ExampleBadge = ({ children }: { children: ReactNode }) => (
  <Badge
    variant="outline"
    className="h-auto py-1 text-[13px] font-normal text-muted-foreground dark:border-subtle-foreground"
  >
    {children}
  </Badge>
);
