import type { DemoGrant } from "@/lib/types/models";

// Chat time is charged in fractions of a minute, so this can be fractional.
export const demoMinutesLeft = (grant: DemoGrant) =>
  Math.max(grant.minutesBudget - grant.minutesUsed, 0);

export const hasDemoMinutesLeft = (grant: DemoGrant) =>
  demoMinutesLeft(grant) > 0;
