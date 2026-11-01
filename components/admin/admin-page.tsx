import { ArrowLeftIcon } from "@heroicons/react/24/outline";
import Link from "next/link";
import type { ReactNode } from "react";

type AdminPageProps = {
  title: string;
  description: string;
  backLink?: { href: string; label: string };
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
      {backLink && (
        <Link
          href={backLink.href}
          className="flex w-fit items-center gap-2 text-sm text-muted-foreground transition-colors hover:text-foreground"
        >
          <ArrowLeftIcon aria-hidden className="size-4" />
          {backLink.label}
        </Link>
      )}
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
