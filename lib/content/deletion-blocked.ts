import type { WorkItemBillingStatus } from "@/lib/work-items/billing-state";

// Why the admin's Delete is off. The action returns the same words if a
// stale page sends it anyway.
export const projectDeletionBlockedReason =
  "A signed agreement, payments, a plan or open requests are tied to this project, so it can't be deleted. Payments you recorded yourself can be deleted first.";

// Short enough for the work items table's actions column.
export const workItemDeletionBlockedReasons: Record<
  WorkItemBillingStatus,
  string
> = {
  billed: "Billed: cancel its payment request to delete it.",
  paid: "Paid, so it stays on record.",
};
