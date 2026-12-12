import type { ReactNode } from "react";
import { WorkItemStatusBadge } from "@/components/portal/status-badge";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  workItemKindLabel,
  workItemPriorityLabel,
} from "@/lib/content/work-item-labels";
import type { WorkItem } from "@/lib/types/models";
import { cn } from "@/lib/utils";

type WorkItemListProps = {
  items: readonly WorkItem[];
  // Shown instead of the list when there are no items.
  emptyState: ReactNode;
};

const listName = "Your work items";

// Clients paste long notes, so text keeps its line breaks and wraps anywhere
// rather than widening the layout.
const longTextClassName = "whitespace-pre-line wrap-anywhere";

const NoDoneWhen = () => <span className="text-subtle-foreground">None</span>;

// The columns of the client's own spreadsheet, in the same order.
const WorkItemTable = ({ items }: { items: readonly WorkItem[] }) => (
  <div className="hidden rounded-2xl border border-border bg-card lg:block">
    <Table aria-label={listName} className="table-fixed">
      <TableHeader>
        <TableRow>
          <TableHead className="w-18 px-4">Order</TableHead>
          <TableHead className="w-26">Priority</TableHead>
          <TableHead className="w-38">Status</TableHead>
          <TableHead className="w-24">Type</TableHead>
          <TableHead className="w-[18%] whitespace-normal">Where</TableHead>
          <TableHead className="whitespace-normal">Exact change</TableHead>
          <TableHead className="w-[22%] px-4 whitespace-normal">
            Done when / dependency
          </TableHead>
        </TableRow>
      </TableHeader>
      <TableBody>
        {items.map((item) => (
          <TableRow key={item.id}>
            <TableCell className="px-4 tabular-nums">{item.order}</TableCell>
            <TableCell>{workItemPriorityLabel(item.priority)}</TableCell>
            <TableCell>
              <WorkItemStatusBadge status={item.status} />
            </TableCell>
            <TableCell>{workItemKindLabel(item.kind)}</TableCell>
            <TableCell className={cn("font-medium", longTextClassName)}>
              {item.where}
            </TableCell>
            <TableCell className={longTextClassName}>{item.change}</TableCell>
            <TableCell
              className={cn("px-4 text-muted-foreground", longTextClassName)}
            >
              {item.doneWhen ?? <NoDoneWhen />}
            </TableCell>
          </TableRow>
        ))}
      </TableBody>
    </Table>
  </div>
);

type CardDetailProps = {
  term: string;
  className?: string;
  children: ReactNode;
};

const CardDetail = ({ term, className, children }: CardDetailProps) => (
  <div className={cn("flex flex-col gap-0.5", className)}>
    <dt className="text-subtle-foreground">{term}</dt>
    <dd>{children}</dd>
  </div>
);

const WorkItemCard = ({ item }: { item: WorkItem }) => (
  <li className="flex flex-col gap-3 px-5 py-4">
    <div className="flex items-start justify-between gap-3">
      <p className={cn("font-medium", longTextClassName)}>{item.where}</p>
      <WorkItemStatusBadge status={item.status} />
    </div>
    <p className={longTextClassName}>{item.change}</p>
    <dl className="grid grid-cols-3 gap-3 text-sm">
      <CardDetail term="Order">
        <span className="tabular-nums">{item.order}</span>
      </CardDetail>
      <CardDetail term="Priority">
        {workItemPriorityLabel(item.priority)}
      </CardDetail>
      <CardDetail term="Type">{workItemKindLabel(item.kind)}</CardDetail>
      {item.doneWhen && (
        <CardDetail
          term="Done when / dependency"
          className={cn("col-span-3 text-muted-foreground", longTextClassName)}
        >
          {item.doneWhen}
        </CardDetail>
      )}
    </dl>
  </li>
);

// Seven columns don't fit a phone, so narrow screens get one card per item.
const WorkItemCards = ({ items }: { items: readonly WorkItem[] }) => (
  <ul
    aria-label={listName}
    className="flex flex-col divide-y divide-border rounded-2xl border border-border bg-card lg:hidden"
  >
    {items.map((item) => (
      <WorkItemCard key={item.id} item={item} />
    ))}
  </ul>
);

export const WorkItemList = ({ items, emptyState }: WorkItemListProps) => {
  if (items.length === 0) return emptyState;

  return (
    <>
      <WorkItemTable items={items} />
      <WorkItemCards items={items} />
    </>
  );
};
