import { ChevronRightIcon } from "@heroicons/react/24/outline";
import Link from "next/link";
import type { ReactNode } from "react";

type RecordListItemProps = {
  href: string;
  title: string;
  // Shown under the title, like the date.
  meta: ReactNode;
  // Shown before the chevron, like an amount and a status.
  trailing: ReactNode;
  // A control of its own, like a receipt link, raised above the row's link.
  action?: ReactNode;
};

// The whole row is clickable; the link's text is the record's title.
export const RecordListItem = ({
  href,
  title,
  meta,
  trailing,
  action,
}: RecordListItemProps) => (
  <li className="relative">
    <div className="flex items-center gap-4 px-5 py-4 transition-colors hover:bg-secondary/60">
      <div className="flex min-w-0 flex-1 flex-col gap-1">
        <Link
          href={href}
          className="truncate font-medium after:absolute after:inset-0 focus-visible:outline-none after:focus-visible:rounded-2xl after:focus-visible:ring-2 after:focus-visible:ring-ring"
        >
          {title}
        </Link>
        <span className="text-sm text-muted-foreground">{meta}</span>
      </div>
      {trailing}
      {action && <div className="relative z-10">{action}</div>}
      <ChevronRightIcon
        aria-hidden
        className="size-4 shrink-0 text-muted-foreground"
      />
    </div>
  </li>
);

export const RecordList = ({ children }: { children: ReactNode }) => (
  <ul className="flex flex-col divide-y divide-border overflow-hidden rounded-2xl border border-border bg-card">
    {children}
  </ul>
);
