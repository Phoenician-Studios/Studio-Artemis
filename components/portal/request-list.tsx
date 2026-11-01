import { ChevronRightIcon, InboxIcon } from "@heroicons/react/24/outline";
import Link from "next/link";
import { EmptyState } from "@/components/portal/empty-state";
import { RequestStatusBadge } from "@/components/portal/status-badge";
import { Button } from "@/components/ui/button";
import { describeServices } from "@/lib/content/project-request-options";
import { formatDate } from "@/lib/format/date";
import { portalRequestHref } from "@/lib/routes";
import { startProjectLink } from "@/lib/site-config";
import type { ProjectRequest } from "@/lib/types/models";

type RequestListProps = { requests: readonly ProjectRequest[] };

const NoRequests = () => (
  <EmptyState
    icon={InboxIcon}
    title="No requests yet"
    description="When you start a project, its request and status appear here."
    action={
      <Button asChild>
        <Link href={startProjectLink.href}>{startProjectLink.label}</Link>
      </Button>
    }
  />
);

export const RequestList = ({ requests }: RequestListProps) => {
  if (requests.length === 0) return <NoRequests />;

  return (
    <ul className="flex flex-col divide-y divide-border overflow-hidden rounded-2xl border border-border bg-card">
      {requests.map((request) => (
        <li key={request.id} className="relative">
          <div className="flex items-center gap-4 px-5 py-4 transition-colors hover:bg-secondary/60">
            <div className="flex min-w-0 flex-1 flex-col gap-1">
              <Link
                href={portalRequestHref(request.id)}
                className="truncate font-medium after:absolute after:inset-0 focus-visible:outline-none after:focus-visible:rounded-2xl after:focus-visible:ring-2 after:focus-visible:ring-ring"
              >
                {describeServices(request.services)}
              </Link>
              <span className="text-sm text-muted-foreground">
                {formatDate(request.createdAt)}
              </span>
            </div>
            <RequestStatusBadge status={request.status} />
            <ChevronRightIcon
              aria-hidden
              className="size-4 shrink-0 text-muted-foreground"
            />
          </div>
        </li>
      ))}
    </ul>
  );
};
