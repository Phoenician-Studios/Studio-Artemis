import { getServerEnv } from "@/lib/env";
import { flagKeys } from "@/lib/launchdarkly/flags";
import { isFlagOn } from "@/lib/launchdarkly/is-flag-on";

/** Whether clients may see and sign agreements, and must before they pay. */
export const isSigningOpen = (): Promise<boolean> =>
  isFlagOn(flagKeys.signAgreements, getServerEnv().SIGN_AGREEMENTS);
