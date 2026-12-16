import type { CancelPlanAction } from "@/components/portal/cancel-plan-button";
import { cancelPlan } from "./actions";

// Binds the cancel action to one plan, for the plan card.
export const cancelPlanFor = (subscriptionId: string): CancelPlanAction =>
  cancelPlan.bind(null, subscriptionId);
