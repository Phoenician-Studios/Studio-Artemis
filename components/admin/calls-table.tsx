import Link from "next/link";
import { CallStatusBadge } from "@/components/admin/status-badges";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  anonymousCallerName,
  channelLabel,
  leadKindLabel,
} from "@/lib/content/receptionist-demo";
import { formatDateTime } from "@/lib/format/date";
import { adminCallHref } from "@/lib/routes";
import type { ReceptionistCall } from "@/lib/types/models";

type CallsTableProps = {
  calls: readonly ReceptionistCall[];
};

// Secondary columns drop away on narrow screens so the table rarely scrolls.
export const CallsTable = ({ calls }: CallsTableProps) => (
  <div className="rounded-2xl border border-border bg-card">
    <Table>
      <TableHeader>
        <TableRow>
          <TableHead className="px-4">Caller</TableHead>
          <TableHead className="hidden md:table-cell">Outcome</TableHead>
          <TableHead className="hidden lg:table-cell">Channel</TableHead>
          <TableHead className="hidden sm:table-cell">Turns</TableHead>
          <TableHead>Status</TableHead>
          <TableHead className="hidden px-4 md:table-cell">Started</TableHead>
        </TableRow>
      </TableHeader>
      <TableBody>
        {calls.map((call) => (
          <TableRow key={call.id}>
            <TableCell className="px-4 py-3">
              <Link
                href={adminCallHref(call.id)}
                className="font-semibold text-foreground hover:text-primary"
              >
                {call.lead?.name ?? anonymousCallerName}
              </Link>
              {call.lead?.email && (
                <p className="text-subtle-foreground">{call.lead.email}</p>
              )}
            </TableCell>
            <TableCell className="hidden md:table-cell">
              {call.lead ? leadKindLabel(call.lead.kind) : "No details taken"}
            </TableCell>
            <TableCell className="hidden lg:table-cell">
              {channelLabel(call.channel)}
              {call.grantId && (
                <p className="text-subtle-foreground">Grant {call.grantId}</p>
              )}
            </TableCell>
            <TableCell className="hidden sm:table-cell">
              {call.turnCount}
            </TableCell>
            <TableCell>
              <CallStatusBadge status={call.status} />
            </TableCell>
            <TableCell className="hidden px-4 text-muted-foreground md:table-cell">
              {formatDateTime(call.startedAt)}
            </TableCell>
          </TableRow>
        ))}
      </TableBody>
    </Table>
  </div>
);
