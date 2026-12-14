import type { ProjectOption } from "@/lib/content/project-request-options";
import type { WorkItemBillingStatus } from "@/lib/work-items/billing-state";
import type {
  WorkItemKind,
  WorkItemPriority,
  WorkItemStatus,
  WorkItemStatusFilter,
} from "@/lib/types/models";
import {
  workItemKinds,
  workItemPriorities,
  workItemStatusFilters,
  workItemStatuses,
} from "@/lib/validation/work-item";

const workItemPriorityLabels: Record<WorkItemPriority, string> = {
  quick_win: "Quick win",
  next: "Next",
  later: "Later",
};

const workItemKindLabels: Record<WorkItemKind, string> = {
  feature: "Feature",
  bug: "Bug",
  content: "Content",
  other: "Other",
};

const workItemStatusLabels: Record<WorkItemStatus, string> = {
  to_do: "To do",
  in_progress: "In progress",
  blocked: "Blocked",
  in_review: "Ready for review",
  done: "Done",
  wont_do: "Won't do",
};

const optionsOf = <Id extends string>(
  ids: readonly Id[],
  labels: Record<Id, string>,
): readonly ProjectOption<Id>[] => ids.map((id) => ({ id, label: labels[id] }));

export const workItemPriorityOptions = optionsOf(
  workItemPriorities,
  workItemPriorityLabels,
);

export const workItemKindOptions = optionsOf(workItemKinds, workItemKindLabels);

export const workItemStatusOptions = optionsOf(
  workItemStatuses,
  workItemStatusLabels,
);

const workItemStatusFilterLabels: Record<WorkItemStatusFilter, string> = {
  open: "Open",
  all: "All",
  ...workItemStatusLabels,
};

export const workItemStatusFilterOptions = optionsOf(
  workItemStatusFilters,
  workItemStatusFilterLabels,
);

export const workItemPriorityLabel = (priority: WorkItemPriority) =>
  workItemPriorityLabels[priority];

export const workItemKindLabel = (kind: WorkItemKind) =>
  workItemKindLabels[kind];

// The type tag a client sees on a billed change. "Other" tells them nothing,
// so those changes go untagged.
export const workItemKindTag = (kind: WorkItemKind): string | undefined =>
  kind === "other" ? undefined : workItemKindLabel(kind);

export const workItemStatusLabel = (status: WorkItemStatus) =>
  workItemStatusLabels[status];

// The same words as the payment request's own status.
const workItemBillingStatusLabels: Record<WorkItemBillingStatus, string> = {
  billed: "Awaiting payment",
  paid: "Paid",
};

export const workItemBillingStatusLabel = (status: WorkItemBillingStatus) =>
  workItemBillingStatusLabels[status];

// People type "Won't do", "wont_do" or "WONT  DO" for the same value, so
// apostrophes go and every other run of non-letters becomes one space.
const normalizeOptionText = (text: string) =>
  text
    .toLowerCase()
    .replace(/['’]/g, "")
    .replace(/[^a-z0-9]+/g, " ")
    .trim();

// Matches a spreadsheet cell against both an option's id and its label.
const optionIdFromText = <Id extends string>(
  options: readonly ProjectOption<Id>[],
  text: string,
): Id | undefined => {
  const wanted = normalizeOptionText(text);
  if (wanted === "") return undefined;
  return options.find(
    ({ id, label }) =>
      normalizeOptionText(id) === wanted ||
      normalizeOptionText(label) === wanted,
  )?.id;
};

export const workItemPriorityFromText = (text: string) =>
  optionIdFromText(workItemPriorityOptions, text);

export const workItemKindFromText = (text: string) =>
  optionIdFromText(workItemKindOptions, text);

export const workItemStatusFromText = (text: string) =>
  optionIdFromText(workItemStatusOptions, text);
