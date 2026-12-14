import { Badge } from "@/components/ui/badge";
import type { User } from "@/lib/types/models";

type AdminsListProps = {
  admins: readonly User[];
  // The signed-in admin, marked so they can find themselves.
  currentUid: string;
};

export const AdminsList = ({ admins, currentUid }: AdminsListProps) => (
  <ul aria-label="Admins" className="flex flex-col divide-y divide-border">
    {admins.map((admin) => (
      <li
        key={admin.id}
        className="flex items-center justify-between gap-4 py-3 first:pt-0 last:pb-0"
      >
        <div className="min-w-0">
          <p className="truncate font-medium">
            {admin.displayName ?? admin.email}
          </p>
          {admin.displayName && (
            <p className="truncate text-sm text-subtle-foreground">
              {admin.email}
            </p>
          )}
        </div>
        {admin.id === currentUid && <Badge variant="secondary">You</Badge>}
      </li>
    ))}
  </ul>
);
