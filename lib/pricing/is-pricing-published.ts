import { getServerEnv } from "@/lib/env";
import { flagKeys } from "@/lib/launchdarkly/flags";
import { isFlagOn } from "@/lib/launchdarkly/is-flag-on";

/** Whether visitors may see prices. */
export const isPricingPublished = (): Promise<boolean> =>
  isFlagOn(flagKeys.showPricing, getServerEnv().SHOW_PRICING);
