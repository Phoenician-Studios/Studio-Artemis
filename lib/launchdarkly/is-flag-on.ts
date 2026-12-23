import { cacheLife } from "next/cache";
import { getServerEnv } from "@/lib/env";
import type { FlagKey } from "@/lib/launchdarkly/flags";
import { readFlag } from "@/lib/launchdarkly/read-flag";

/**
 * A flag's value for the whole site. Cached so pages stay prerendered; they
 * pick up a changed flag in the background about a minute later. Without a
 * LaunchDarkly key, `localValue` from the environment decides.
 */
export const isFlagOn = async (
  flagKey: FlagKey,
  localValue: boolean,
): Promise<boolean> => {
  "use cache";
  cacheLife("minutes");

  const { LAUNCHDARKLY_SDK_KEY } = getServerEnv();
  return LAUNCHDARKLY_SDK_KEY
    ? readFlag(LAUNCHDARKLY_SDK_KEY, flagKey)
    : localValue;
};
