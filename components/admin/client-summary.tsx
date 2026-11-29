import { Detail } from "@/components/content/detail";
import { formatDate } from "@/lib/format/date";
import type { User } from "@/lib/types/models";

export const ClientSummary = ({ client }: { client: User }) => (
  <dl className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
    <Detail term="Email">
      <a
        href={`mailto:${client.email}`}
        className="text-primary hover:text-primary-hover"
      >
        {client.email}
      </a>
    </Detail>
    <Detail term="Role">{client.role === "admin" ? "Admin" : "Client"}</Detail>
    <Detail term="Joined">{formatDate(client.createdAt)}</Detail>
  </dl>
);
