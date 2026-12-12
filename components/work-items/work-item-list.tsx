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

type WorkItemSlots = {
  // Names the list for screen readers.
  label?: string;
  // Admins change the status in place; clients see a badge.
  renderStatus?: (item: WorkItem) => ReactNode;
  // Controls for one item, such as edit and delete.
  renderActions?: (item: WorkItem) => ReactNode;
};

type WorkItemListProps = WorkItemSlots & {
  items: readonly WorkItem[];
  // Shown instead of the list when there are no items.
  emptyState: ReactNode;
};

type WorkItemLayoutProps = Required<WorkItemSlots> & {
  items: readonly WorkItem[];
  hasActions: boolean;
};

// Admins get a status picker and a column of controls, so the text columns
// give up some room.
const columnWidths = {
  client: {
    order: "w-18",
    priority: "w-26",
    status: "w-38",
    type: "w-24",
    where: "w-[18%]",
    doneWhen: "w-[22%]",
  },
  admin: {
    order: "w-16",
    priority: "w-24",
    status: "w-48",
    type: "w-22",
    where: "w-[13%]",
    doneWhen: "w-[17%]",
  },
} as const;

const statusBadge = (item: WorkItem) => (
  <WorkItemStatusBadge status={item.status} />
);

const noActions = () => null;

// Clients paste long notes, so text keeps its line breaks and wraps anywhere
// rather than widening the layout.
const longTextClassName = "whitespace-pre-line wrap-anywhere";

const NoDoneWhen = () => <span className="text-subtle-foreground">None</span>;

// The columns of the client's own spreadsheet, in the same order.
const WorkItemTable = ({
  items,
  label,
  renderStatus,
  renderActions,
  hasActions,
}: WorkItemLayoutProps) => {
  const widths = columnWidths[hasActions ? "admin" : "client"];
  return (
    <div className="hidden rounded-2xl border border-border bg-card lg:block">
      <Table aria-label={label} className="table-fixed">
        <TableHeader>
          <TableRow>
            <TableHead className={cn(widths.order, "px-4")}>Order</TableHead>
            <TableHead className={widths.priority}>Priority</TableHead>
            <TableHead className={widths.status}>Status</TableHead>
            <TableHead className={widths.type}>Type</TableHead>
            <TableHead className={cn(widths.where, "whitespace-normal")}>
              Where
            </TableHead>
            <TableHead className="whitespace-normal">Exact change</TableHead>
            <TableHead
              className={cn(widths.doneWhen, "px-4 whitespace-normal")}
            >
              Done when / dependency
            </TableHead>
            {hasActions && (
              <TableHead className="w-24 px-3">
                <span className="sr-only">Actions</span>
              </TableHead>
            )}
          </TableRow>
        </TableHeader>
        <TableBody>
          {items.map((item) => (
            <TableRow key={item.id}>
              <TableCell className="px-4 tabular-nums">{item.order}</TableCell>
              <TableCell>{workItemPriorityLabel(item.priority)}</TableCell>
              <TableCell>{renderStatus(item)}</TableCell>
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
              {hasActions && (
                <TableCell className="px-3">{renderActions(item)}</TableCell>
              )}
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </div>
  );
};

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

type WorkItemCardProps = Pick<
  WorkItemLayoutProps,
  "renderStatus" | "renderActions"
> & { item: WorkItem };

const WorkItemCard = ({
  item,
  renderStatus,
  renderActions,
}: WorkItemCardProps) => (
  <li className="flex flex-col gap-3 px-5 py-4">
    <div className="flex flex-wrap items-start justify-between gap-3">
      <p className={cn("font-medium", longTextClassName)}>{item.where}</p>
      {renderStatus(item)}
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
    {renderActions(item)}
  </li>
);

// Seven columns don't fit a phone, so narrow screens get one card per item.
const WorkItemCards = ({
  items,
  label,
  renderStatus,
  renderActions,
}: WorkItemLayoutProps) => (
  <ul
    aria-label={label}
    className="flex flex-col divide-y divide-border rounded-2xl border border-border bg-card lg:hidden"
  >
    {items.map((item) => (
      <WorkItemCard
        key={item.id}
        item={item}
        renderStatus={renderStatus}
        renderActions={renderActions}
      />
    ))}
  </ul>
);

export const WorkItemList = ({
  items,
  emptyState,
  label = "Your work items",
  renderStatus = statusBadge,
  renderActions,
}: WorkItemListProps) => {
  if (items.length === 0) return emptyState;

  const layout: WorkItemLayoutProps = {
    items,
    label,
    renderStatus,
    renderActions: renderActions ?? noActions,
    hasActions: renderActions !== undefined,
  };
  return (
    <>
      <WorkItemTable {...layout} />
      <WorkItemCards {...layout} />
    </>
  );
};
