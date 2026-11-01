import Link from "next/link";
import { requestStatusOptions } from "@/lib/content/request-statuses";
import { adminRequestsHref } from "@/lib/routes";
import type { ProjectRequestStatus } from "@/lib/types/models";
import { cn } from "@/lib/utils";

type RequestStatusFilterProps = {
  // Undefined while every request is shown.
  current?: ProjectRequestStatus;
};

const filters = [
  { id: undefined, label: "All" },
  ...requestStatusOptions,
] as const;

// Plain links, so a filtered list can be bookmarked and works without JS.
export const RequestStatusFilter = ({ current }: RequestStatusFilterProps) => (
  <nav aria-label="Filter by status" className="flex flex-wrap gap-2">
    {filters.map(({ id, label }) => {
      const isCurrent = id === current;
      return (
        <Link
          key={label}
          href={adminRequestsHref(id)}
          aria-current={isCurrent ? "page" : undefined}
          className={cn(
            "rounded-full border px-4 py-1.5 text-sm transition-colors",
            isCurrent
              ? "border-primary bg-primary text-primary-foreground"
              : "border-input text-muted-foreground hover:text-foreground",
          )}
        >
          {label}
        </Link>
      );
    })}
  </nav>
);
