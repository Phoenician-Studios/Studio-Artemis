import type { ReactNode } from "react";
import { BackLink } from "@/components/layout/back-link";
import type { NavLink } from "@/lib/site-config";

type AdminPageProps = {
  title: string;
  description: string;
  backLink?: NavLink;
  // Controls shown beside the title, such as the status picker.
  actions?: ReactNode;
  children: ReactNode;
};

export const AdminPage = ({
  title,
  description,
  backLink,
  actions,
  children,
}: AdminPageProps) => (
  <div className="flex flex-col gap-8">
    <div className="flex flex-col gap-4">
      {backLink && <BackLink {...backLink} />}
      <div className="flex flex-col gap-6 sm:flex-row sm:items-end sm:justify-between">
        <div className="flex min-w-0 flex-col gap-2">
          <h1 className="font-heading text-3xl font-bold break-words sm:text-4xl">
            {title}
          </h1>
          <p className="text-muted-foreground">{description}</p>
        </div>
        {actions}
      </div>
    </div>
    {children}
  </div>
);
