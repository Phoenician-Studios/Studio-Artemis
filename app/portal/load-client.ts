import "server-only";
import { requireUser } from "@/lib/auth/current-user";
import { getAccountLinkingService } from "@/lib/services/account-linking-service";
import type { SessionUser } from "@/lib/services/auth-service";

/**
 * The signed-in client, once requests they sent as a guest are on their
 * account. Runs on the pages that list requests instead of at sign-up: a new
 * account may verify its email in another tab and come back anywhere. The
 * page still opens when linking fails, and the next visit tries again.
 */
export const loadClient = async (returnTo: string): Promise<SessionUser> => {
  const user = await requireUser(returnTo);
  try {
    await getAccountLinkingService().linkOwnRequests(user);
  } catch (error) {
    console.error("Linking guest requests failed", error);
  }
  return user;
};
