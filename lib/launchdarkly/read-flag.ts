import "server-only";
import {
  init,
  type LDClient,
  type LDContext,
} from "@launchdarkly/node-server-sdk";
import type { FlagKey } from "@/lib/launchdarkly/flags";

// Flags switch things for the whole site, so there is no visitor to describe.
const siteContext: LDContext = {
  kind: "site",
  key: "studio-artemis",
  anonymous: true,
};

const connectTimeoutSeconds = 3;

// How LaunchDarkly knows the flag is still in use. Only a statistic, so a
// failure must not change what visitors see.
const reportFlagUse = (client: LDClient) => client.flush().catch(() => {});

/**
 * Asks LaunchDarkly for a flag's value now. Off when it can't be reached, so
 * an outage never publishes something unreleased.
 *
 * Connects for each read instead of keeping one client: reads are cached, and
 * a client that sleeps between them on a paused server would answer with the
 * value it last saw. An open connection would also keep `next build` running.
 */
export const readFlag = async (
  sdkKey: string,
  flagKey: FlagKey,
): Promise<boolean> => {
  const client = init(sdkKey, { stream: false });
  try {
    await client.waitForInitialization({ timeout: connectTimeoutSeconds });
    const isOn = await client.boolVariation(flagKey, siteContext, false);
    await reportFlagUse(client);
    return isOn;
  } catch (error) {
    console.error(`Could not read the ${flagKey} flag`, error);
    return false;
  } finally {
    client.close();
  }
};
