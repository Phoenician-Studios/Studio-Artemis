import { workItemKindLabel } from "@/lib/content/work-item-labels";
import type { WorkItem, WorkItemKind } from "@/lib/types/models";
import { maxPaymentRequestItemDescriptionLength } from "@/lib/validation/payment-request";

// "Other: …" tells the client nothing, so those lines go without a label.
const kindPrefix = (kind: WorkItemKind) =>
  kind === "other" ? "" : `${workItemKindLabel(kind)}: `;

const ellipsis = "…";

const truncate = (text: string, maxLength: number) =>
  text.length <= maxLength
    ? text
    : `${text.slice(0, maxLength - ellipsis.length).trimEnd()}${ellipsis}`;

/**
 * A payment request line describing one work item, for the admin to price.
 * Checkout shows one line of text, so the change's line breaks are folded.
 */
export const billingLineFor = ({
  kind,
  change,
}: Pick<WorkItem, "kind" | "change">): string =>
  truncate(
    `${kindPrefix(kind)}${change.replace(/\s+/g, " ").trim()}`,
    maxPaymentRequestItemDescriptionLength,
  );
