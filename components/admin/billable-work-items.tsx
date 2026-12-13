"use client";

import { BanknotesIcon } from "@heroicons/react/24/outline";
import { useState } from "react";
import {
  AdminWorkItemsTable,
  type WorkItemActions,
} from "@/components/admin/admin-work-items-table";
import { PaymentRequestDialog } from "@/components/admin/payment-request-dialog";
import type { CreatePaymentRequest } from "@/components/admin/payment-request-form";
import { Button } from "@/components/ui/button";
import type { WorkItem } from "@/lib/types/models";
import { maxPaymentRequestWorkItems } from "@/lib/validation/payment-request";
import { billingLineFor } from "@/lib/work-items/billing-lines";
import type { WorkItemBillingStates } from "@/lib/work-items/billing-state";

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

const noSelection: ReadonlySet<string> = new Set();

const withSelected = (
  ids: ReadonlySet<string>,
  itemId: string,
  selected: boolean,
): ReadonlySet<string> => {
  const next = new Set(ids);
  if (selected) next.add(itemId);
  else next.delete(itemId);
  return next;
};

/**
 * A client's work items, where the admin ticks the ones to bill together in
 * one payment request, priced per item or as one package.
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
  // In list order, and without items billed since they were ticked (another
  // tab, or the refresh after billing).
  const selected = items.filter(
    ({ id }) => selectedIds.has(id) && !billingStates.has(id),
  );

  return (
    <div className="flex flex-col gap-4">
      {items.length > 0 && (
        <div className="flex flex-wrap items-center justify-between gap-3">
          <p className="text-sm text-muted-foreground">
            Tick changes to bill them together in one payment request.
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
              <Button variant="outline" disabled={selected.length === 0}>
                <BanknotesIcon aria-hidden />
                Bill selected ({selected.length})
              </Button>
            }
          />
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
