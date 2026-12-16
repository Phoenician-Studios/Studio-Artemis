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

// What the list shows of an item. An import preview's rows have no order
// until they are stored, when they go to the end of the list.
export type WorkItemListItem = Pick<
  WorkItem,
  "id" | "priority" | "kind" | "status" | "where" | "change" | "doneWhen"
> & { order?: number };

type WorkItemSlots<Item extends WorkItemListItem> = {
  // Names the list for screen readers.
  label?: string;
  // Admins change the status in place; clients see a badge.
  renderStatus?: (item: Item) => ReactNode;
  // Controls for one item, such as edit and delete.
  renderActions?: (item: Item) => ReactNode;
  // A checkbox to pick the item, such as for billing. Leads each row.
  renderSelect?: (item: Item) => ReactNode;
};

type WorkItemListProps<Item extends WorkItemListItem> = WorkItemSlots<Item> & {
  items: readonly Item[];
  // Shown instead of the list when there are no items.
  emptyState: ReactNode;
};

type WorkItemLayoutProps<Item extends WorkItemListItem> = Required<
  WorkItemSlots<Item>
> & {
  items: readonly Item[];
  hasActions: boolean;
  hasSelect: boolean;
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

const statusBadge = (item: WorkItemListItem) => (
  <WorkItemStatusBadge status={item.status} />
);

const nothing = () => null;

// Clients paste long notes, so text keeps its line breaks and wraps anywhere
// rather than widening the layout.
const longTextClassName = "whitespace-pre-line wrap-anywhere";

const NoDoneWhen = () => <span className="text-subtle-foreground">None</span>;

const orderOf = ({ order }: WorkItemListItem) => order ?? "Last";

// The columns of the client's own spreadsheet, in the same order.
const WorkItemTable = <Item extends WorkItemListItem>({
  items,
  label,
  renderStatus,
  renderActions,
  renderSelect,
  hasActions,
  hasSelect,
}: WorkItemLayoutProps<Item>) => {
  const widths = columnWidths[hasActions ? "admin" : "client"];
  return (
    <div className="hidden rounded-2xl border border-border bg-card lg:block">
      <Table aria-label={label} className="table-fixed">
        <TableHeader>
          <TableRow>
            {hasSelect && (
              <TableHead className="w-10 pr-0 pl-4">
                <span className="sr-only">Select</span>
              </TableHead>
            )}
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
              {hasSelect && (
                <TableCell className="pr-0 pl-4">
                  {renderSelect(item)}
                </TableCell>
              )}
              <TableCell className="px-4 tabular-nums">
                {orderOf(item)}
              </TableCell>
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

type WorkItemCardProps<Item extends WorkItemListItem> = Pick<
  WorkItemLayoutProps<Item>,
  "renderStatus" | "renderActions" | "renderSelect"
> & { item: Item };

const WorkItemCard = <Item extends WorkItemListItem>({
  item,
  renderStatus,
  renderActions,
  renderSelect,
}: WorkItemCardProps<Item>) => (
  <li className="flex flex-col gap-3 px-5 py-4">
    {/* A fixed direction per breakpoint, so the status sits in the same
        place on every card whatever the title's length. */}
    <div className="flex flex-col items-start gap-3 sm:flex-row sm:justify-between">
      <div className="flex min-w-0 flex-1 items-start gap-3">
        {renderSelect(item)}
        <p className={cn("font-medium", longTextClassName)}>{item.where}</p>
      </div>
      <div className="shrink-0">{renderStatus(item)}</div>
    </div>
    <p className={longTextClassName}>{item.change}</p>
    <dl className="grid grid-cols-3 gap-3 text-sm">
      <CardDetail term="Order">
        <span className="tabular-nums">{orderOf(item)}</span>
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
const WorkItemCards = <Item extends WorkItemListItem>({
  items,
  label,
  renderStatus,
  renderActions,
  renderSelect,
}: WorkItemLayoutProps<Item>) => (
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
        renderSelect={renderSelect}
      />
    ))}
  </ul>
);

export const WorkItemList = <Item extends WorkItemListItem>({
  items,
  emptyState,
  label = "Your work items",
  renderStatus = statusBadge,
  renderActions,
  renderSelect,
}: WorkItemListProps<Item>) => {
  if (items.length === 0) return emptyState;

  const layout: WorkItemLayoutProps<Item> = {
    items,
    label,
    renderStatus,
    renderActions: renderActions ?? nothing,
    renderSelect: renderSelect ?? nothing,
    hasActions: renderActions !== undefined,
    hasSelect: renderSelect !== undefined,
  };
  return (
    <>
      <WorkItemTable {...layout} />
      <WorkItemCards {...layout} />
    </>
  );
};
