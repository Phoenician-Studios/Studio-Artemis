import type { WorkItemActions } from "@/components/admin/admin-work-items-table";
import {
  deleteWorkItem,
  updateWorkItem,
  updateWorkItemStatus,
} from "./work-item-actions";

// The row controls on both admin pages that list work items.
export const workItemActions: WorkItemActions = {
  updateWorkItemStatus,
  updateWorkItem,
  deleteWorkItem,
};
