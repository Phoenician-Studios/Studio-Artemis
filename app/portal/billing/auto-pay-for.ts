import type { AutoPayAction } from "@/components/portal/plan-auto-pay";
import { setPlanAutoPay } from "./actions";

// Binds the auto pay action to one plan, for the plan card.
export const autoPayFor = (subscriptionId: string): AutoPayAction =>
  setPlanAutoPay.bind(null, subscriptionId);
