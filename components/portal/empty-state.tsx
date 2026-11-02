import type { ComponentType, ReactNode, SVGProps } from "react";

type EmptyStateProps = {
  icon: ComponentType<SVGProps<SVGSVGElement>>;
  title: string;
  description: string;
  action?: ReactNode;
};

export const EmptyState = ({
  icon: Icon,
  title,
  description,
  action,
}: EmptyStateProps) => (
  <div className="flex flex-col items-center gap-4 rounded-2xl border border-dashed border-input bg-card px-6 py-12 text-center sm:py-16">
    <Icon aria-hidden className="size-10 text-primary" />
    <div className="flex max-w-md flex-col gap-2">
      <h2 className="font-heading text-xl font-bold">{title}</h2>
      <p className="text-muted-foreground">{description}</p>
    </div>
    {action}
  </div>
);
