import { cacheLife } from "next/cache";
import { getServerEnv } from "@/lib/env";
import { flagKeys } from "@/lib/launchdarkly/flags";
import { readFlag } from "@/lib/launchdarkly/read-flag";

/**
 * Whether visitors may see prices. Cached so pages stay prerendered; they pick
 * up a changed flag in the background about a minute later.
 */
export const isPricingPublished = async (): Promise<boolean> => {
  "use cache";
  cacheLife("minutes");

  const { LAUNCHDARKLY_SDK_KEY, SHOW_PRICING } = getServerEnv();
  if (!LAUNCHDARKLY_SDK_KEY) return SHOW_PRICING;

  return readFlag(LAUNCHDARKLY_SDK_KEY, flagKeys.showPricing);
};
