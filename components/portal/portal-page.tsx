import type { ReactNode } from "react";

type PortalPageProps = {
  title: string;
  description: string;
  children: ReactNode;
};

export const PortalPage = ({
  title,
  description,
  children,
}: PortalPageProps) => (
  <div className="flex flex-col gap-8">
    <div className="flex flex-col gap-2">
      <h1 className="font-heading text-3xl font-bold sm:text-4xl">{title}</h1>
      <p className="text-muted-foreground">{description}</p>
    </div>
    {children}
  </div>
);
