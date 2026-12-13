import {
  DeliveryStatusBadge,
  RequestStatusBadge,
} from "@/components/admin/status-badges";
import { LinkedRow, RowLink } from "@/components/admin/row-link";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  budgetLabel,
  projectTitle,
} from "@/lib/content/project-request-options";
import { formatDate } from "@/lib/format/date";
import { deliveryStatusOf } from "@/lib/project-requests/delivery";
import { adminRequestHref } from "@/lib/routes";
import type { ProjectRequest } from "@/lib/types/models";

type RequestsTableProps = {
  requests: readonly ProjectRequest[];
};

// Secondary columns drop away on narrow screens so the table rarely scrolls.
export const RequestsTable = ({ requests }: RequestsTableProps) => (
  <div className="rounded-2xl border border-border bg-card">
    <Table>
      <TableHeader>
        <TableRow>
          <TableHead className="px-4">Client</TableHead>
          <TableHead className="hidden md:table-cell">Company</TableHead>
          <TableHead className="hidden lg:table-cell">Project</TableHead>
          <TableHead className="hidden md:table-cell">Budget</TableHead>
          <TableHead>Status</TableHead>
          <TableHead className="hidden px-4 sm:table-cell">Received</TableHead>
        </TableRow>
      </TableHeader>
      <TableBody>
        {requests.map((request) => {
          const deliveryStatus = deliveryStatusOf(request);
          return (
            <LinkedRow key={request.id}>
              <TableCell className="px-4 py-3">
                <RowLink href={adminRequestHref(request.id)}>
                  {request.name}
                </RowLink>
                <p className="text-subtle-foreground">{request.email}</p>
              </TableCell>
              <TableCell className="hidden md:table-cell">
                {request.company}
              </TableCell>
              <TableCell className="hidden whitespace-normal lg:table-cell">
                {projectTitle(request)}
              </TableCell>
              <TableCell className="hidden md:table-cell">
                {budgetLabel(request.budget)}
              </TableCell>
              <TableCell>
                {/* A won project also shows where its work stands. */}
                <div className="flex flex-wrap gap-1">
                  <RequestStatusBadge status={request.status} />
                  {deliveryStatus && (
                    <DeliveryStatusBadge status={deliveryStatus} />
                  )}
                </div>
              </TableCell>
              <TableCell className="hidden px-4 text-muted-foreground sm:table-cell">
                {formatDate(request.createdAt)}
              </TableCell>
            </LinkedRow>
          );
        })}
      </TableBody>
    </Table>
  </div>
);
