import Link from "next/link";
import { RequestStatusBadge } from "@/components/admin/status-badges";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  budgetOptions,
  describeProjectPicks,
  labelOf,
} from "@/lib/content/project-request-options";
import { formatDate } from "@/lib/format/date";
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
          <TableHead className="hidden lg:table-cell">Services</TableHead>
          <TableHead className="hidden md:table-cell">Budget</TableHead>
          <TableHead>Status</TableHead>
          <TableHead className="hidden px-4 sm:table-cell">Received</TableHead>
        </TableRow>
      </TableHeader>
      <TableBody>
        {requests.map((request) => (
          <TableRow key={request.id}>
            <TableCell className="px-4 py-3">
              <Link
                href={adminRequestHref(request.id)}
                className="font-semibold text-foreground hover:text-primary"
              >
                {request.name}
              </Link>
              <p className="text-subtle-foreground">{request.email}</p>
            </TableCell>
            <TableCell className="hidden md:table-cell">
              {request.company}
            </TableCell>
            <TableCell className="hidden whitespace-normal lg:table-cell">
              {describeProjectPicks({ services: request.services })}
            </TableCell>
            <TableCell className="hidden md:table-cell">
              {labelOf(budgetOptions, request.budget)}
            </TableCell>
            <TableCell>
              <RequestStatusBadge status={request.status} />
            </TableCell>
            <TableCell className="hidden px-4 text-muted-foreground sm:table-cell">
              {formatDate(request.createdAt)}
            </TableCell>
          </TableRow>
        ))}
      </TableBody>
    </Table>
  </div>
);
