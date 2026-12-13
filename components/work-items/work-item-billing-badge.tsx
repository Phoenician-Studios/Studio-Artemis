import Link from "next/link";
import type { ComponentProps } from "react";
import { Badge } from "@/components/ui/badge";
import { workItemBillingStatusLabel } from "@/lib/content/work-item-labels";
import type { WorkItemBillingStatus } from "@/lib/work-items/billing-state";

type BadgeVariant = ComponentProps<typeof Badge>["variant"];

const workItemBillingVariants: Record<WorkItemBillingStatus, BadgeVariant> = {
  billed: "secondary",
  paid: "default",
};

// Clients follow the badge to the payment request; the label names the item,
// since every billed row has a badge with the same words.
type BillingLinkProps = { href: string; linkLabel: string };

type WorkItemBillingBadgeProps = { status: WorkItemBillingStatus } & (
  BillingLinkProps | { href?: never; linkLabel?: never }
);

/** Whether a work item is on a request awaiting payment, or paid for. */
export const WorkItemBillingBadge = ({
  status,
  href,
  linkLabel,
}: WorkItemBillingBadgeProps) => {
  const variant = workItemBillingVariants[status];
  const label = workItemBillingStatusLabel(status);
  if (href === undefined) return <Badge variant={variant}>{label}</Badge>;
  return (
    <Badge variant={variant} asChild>
      <Link href={href} aria-label={linkLabel}>
        {label}
      </Link>
    </Badge>
  );
};
