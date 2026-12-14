"use client";

import { BanknotesIcon } from "@heroicons/react/24/outline";
import { useId, useState } from "react";
import {
  AdminWorkItemsTable,
  type WorkItemActions,
} from "@/components/admin/admin-work-items-table";
import { PaymentRequestDialog } from "@/components/admin/payment-request-dialog";
import type { CreatePaymentRequest } from "@/components/admin/payment-request-form";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Label } from "@/components/ui/label";
import { formatDate, formatDateTime } from "@/lib/format/date";
import type { WorkItem } from "@/lib/types/models";
import { maxPaymentRequestWorkItems } from "@/lib/validation/payment-request";
import { billingLineFor } from "@/lib/work-items/billing-lines";
import type { WorkItemBillingStates } from "@/lib/work-items/billing-state";
import {
  importedSheetsOf,
  type ImportedSheet,
} from "@/lib/work-items/imported-sheets";

type BillableWorkItemsProps = {
  items: readonly WorkItem[];
  label: string;
  emptyMessage: string;
  actions: WorkItemActions;
  billingStates: WorkItemBillingStates;
  clientName: string;
  // Stores one payment request for the selected items.
  onBill: CreatePaymentRequest;
};

type Selection = ReadonlySet<string>;

const noSelection: Selection = new Set();

const withSelected = (
  ids: Selection,
  itemId: string,
  selected: boolean,
): Selection => {
  const next = new Set(ids);
  if (selected) next.add(itemId);
  else next.delete(itemId);
  return next;
};

// A request bills a limited number of items, so a bigger pick is cut short.
const selectionOf = (itemIds: readonly string[]): Selection =>
  new Set(itemIds.slice(0, maxPaymentRequestWorkItems));

type CheckedState = boolean | "indeterminate";

const checkedStateOf = (
  isAllSelected: boolean,
  isAnySelected: boolean,
): CheckedState => {
  if (isAllSelected) return true;
  return isAnySelected ? "indeterminate" : false;
};

type SelectAllProps = {
  billableCount: number;
  selectedCount: number;
  onSelectAll: (selected: boolean) => void;
};

const SelectAll = ({
  billableCount,
  selectedCount,
  onSelectAll,
}: SelectAllProps) => {
  const id = useId();
  const selectableCount = Math.min(billableCount, maxPaymentRequestWorkItems);
  const isAllSelected = selectedCount > 0 && selectedCount >= selectableCount;
  const checked = checkedStateOf(isAllSelected, selectedCount > 0);
  return (
    <div className="flex items-center gap-2">
      <Checkbox
        id={id}
        checked={checked}
        onCheckedChange={() => onSelectAll(!isAllSelected)}
      />
      <Label htmlFor={id} className="text-sm">
        Select all ({billableCount})
      </Label>
    </div>
  );
};

// Sheets uploaded the same day would read alike, so those show the time too.
const sheetDateLabelsOf = (sheets: readonly ImportedSheet[]) => {
  const days = sheets.map(({ importedAt }) => formatDate(importedAt));
  const sharesDay = (day: string) =>
    days.filter((other) => other === day).length > 1;
  return sheets.map(({ importedAt }, index) => {
    const day = days[index] ?? formatDate(importedAt);
    return sharesDay(day) ? formatDateTime(importedAt) : day;
  });
};

type SelectSheetButtonProps = {
  sheet: ImportedSheet;
  dateLabel: string;
  onSelect: (itemIds: readonly string[]) => void;
};

const SelectSheetButton = ({
  sheet,
  dateLabel,
  onSelect,
}: SelectSheetButtonProps) => (
  <Button
    type="button"
    variant="outline"
    size="sm"
    onClick={() => onSelect(sheet.itemIds)}
  >
    {`Select sheet uploaded ${dateLabel} (${sheet.itemIds.length})`}
  </Button>
);

/**
 * A client's work items, where the admin picks the ones to bill together in
 * one payment request, priced as one package or per item. A whole uploaded
 * sheet, or every unbilled item, is picked in one click.
 */
export const BillableWorkItems = ({
  items,
  label,
  emptyMessage,
  actions,
  billingStates,
  clientName,
  onBill,
}: BillableWorkItemsProps) => {
  const [selectedIds, setSelectedIds] = useState(noSelection);
  // Items billed since they were ticked (another tab, or the refresh after
  // billing) drop out of the selection.
  const billable = items.filter(({ id }) => !billingStates.has(id));
  const selected = billable.filter(({ id }) => selectedIds.has(id));
  const sheets = importedSheetsOf(billable);
  const sheetDateLabels = sheetDateLabelsOf(sheets);

  const selectAll = (isSelected: boolean) =>
    setSelectedIds(
      isSelected ? selectionOf(billable.map(({ id }) => id)) : noSelection,
    );

  const selectSheet = (itemIds: readonly string[]) =>
    setSelectedIds(selectionOf(itemIds));

  return (
    <div className="flex flex-col gap-4">
      {items.length > 0 && (
        <div className="flex flex-col gap-3">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <p className="text-sm text-muted-foreground">
              Pick changes to bill them together in one payment request, at one
              price or one by one.
            </p>
            <PaymentRequestDialog
              clientName={clientName}
              onCreate={onBill}
              prefill={{
                descriptions: selected.map(billingLineFor),
                workItemIds: selected.map(({ id }) => id),
              }}
              onCreated={() => setSelectedIds(noSelection)}
              trigger={
                <Button disabled={selected.length === 0}>
                  <BanknotesIcon aria-hidden />
                  Bill selected ({selected.length})
                </Button>
              }
            />
          </div>
          {billable.length > 0 && (
            <div className="flex flex-wrap items-center gap-3">
              <SelectAll
                billableCount={billable.length}
                selectedCount={selected.length}
                onSelectAll={selectAll}
              />
              {sheets.map((sheet, index) => (
                <SelectSheetButton
                  key={sheet.importId}
                  sheet={sheet}
                  dateLabel={sheetDateLabels[index] ?? ""}
                  onSelect={selectSheet}
                />
              ))}
            </div>
          )}
        </div>
      )}
      <AdminWorkItemsTable
        items={items}
        label={label}
        emptyMessage={emptyMessage}
        actions={actions}
        billingStates={billingStates}
        selection={{
          isSelected: (itemId) => selectedIds.has(itemId),
          canSelectMore: selected.length < maxPaymentRequestWorkItems,
          onSelectedChange: (itemId, isSelected) =>
            setSelectedIds((ids) => withSelected(ids, itemId, isSelected)),
        }}
      />
    </div>
  );
};
