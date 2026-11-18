import "server-only";
import { getCurrentUser } from "@/lib/auth/current-user";
import type { DemoCredential } from "@/lib/services/demo-chat-service";

export const noDemoCredentialMessage =
  "Sign in or open your demo link to use the chat demo.";

// A link token, when the request carries one, else the verified session. The
// grant behind either is resolved and checked by the chat service.
export const resolveDemoCredential = async (
  token: string | undefined,
): Promise<DemoCredential | undefined> => {
  if (token !== undefined) return { kind: "link", token };
  const user = await getCurrentUser();
  return user && { kind: "account", uid: user.uid };
};
