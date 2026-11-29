import Link from "next/link";
import { Badge } from "@/components/ui/badge";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { formatDate } from "@/lib/format/date";
import { adminClientHref } from "@/lib/routes";
import type { User } from "@/lib/types/models";

type ClientsTableProps = {
  clients: readonly User[];
};

// Accounts can exist without a display name (email sign-up before a name was
// asked for), so the email stands in.
const nameOf = ({ displayName, email }: User) => displayName ?? email;

export const ClientsTable = ({ clients }: ClientsTableProps) => (
  <div className="rounded-2xl border border-border bg-card">
    <Table>
      <TableHeader>
        <TableRow>
          <TableHead className="px-4">Client</TableHead>
          <TableHead>Role</TableHead>
          <TableHead className="hidden px-4 sm:table-cell">Joined</TableHead>
        </TableRow>
      </TableHeader>
      <TableBody>
        {clients.map((client) => (
          <TableRow key={client.id}>
            <TableCell className="px-4 py-3">
              <Link
                href={adminClientHref(client.id)}
                className="font-semibold text-foreground hover:text-primary"
              >
                {nameOf(client)}
              </Link>
              <p className="text-subtle-foreground">{client.email}</p>
            </TableCell>
            <TableCell>
              <Badge
                variant={client.role === "admin" ? "default" : "secondary"}
              >
                {client.role === "admin" ? "Admin" : "Client"}
              </Badge>
            </TableCell>
            <TableCell className="hidden px-4 text-muted-foreground sm:table-cell">
              {formatDate(client.createdAt)}
            </TableCell>
          </TableRow>
        ))}
      </TableBody>
    </Table>
  </div>
);
