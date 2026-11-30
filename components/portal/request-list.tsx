import { InboxIcon } from "@heroicons/react/24/outline";
import Link from "next/link";
import { EmptyState } from "@/components/portal/empty-state";
import { RecordList, RecordListItem } from "@/components/portal/record-list";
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
    <RecordList>
      {requests.map((request) => (
        <RecordListItem
          key={request.id}
          href={portalRequestHref(request.id)}
          title={describeServices(request.services)}
          meta={formatDate(request.createdAt)}
          trailing={<RequestStatusBadge status={request.status} />}
        />
      ))}
    </RecordList>
  );
};
