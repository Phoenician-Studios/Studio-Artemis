import type { ServerEnv } from "@/lib/env";

export type AdminCredential =
  | {
      kind: "serviceAccount";
      projectId: string;
      clientEmail: string;
      privateKey: string;
    }
  | { kind: "emulator" }
  // Workers have no application default credentials to fall back on.
  | { kind: "missing" };

type CredentialEnv = Partial<
  Pick<
    ServerEnv,
    | "FIREBASE_PROJECT_ID"
    | "FIREBASE_CLIENT_EMAIL"
    | "FIREBASE_PRIVATE_KEY"
    | "FIRESTORE_EMULATOR_HOST"
    | "FIREBASE_AUTH_EMULATOR_HOST"
  >
>;

const wrappingQuotes = /^(["'])([\s\S]*)\1$/;

// The key is pasted into a dashboard or `wrangler secret put` by hand, so it may arrive quoted and with the
// literal "\n" escapes from the service account JSON instead of newlines.
export const normalizePrivateKey = (rawKey: string): string => {
  const trimmed = rawKey.trim();
  const unquoted = trimmed.match(wrappingQuotes)?.[2] ?? trimmed;

  return unquoted.replace(/\\n/g, "\n");
};

export const resolveAdminCredential = (env: CredentialEnv): AdminCredential => {
  if (
    env.FIREBASE_PROJECT_ID &&
    env.FIREBASE_CLIENT_EMAIL &&
    env.FIREBASE_PRIVATE_KEY
  ) {
    return {
      kind: "serviceAccount",
      projectId: env.FIREBASE_PROJECT_ID,
      clientEmail: env.FIREBASE_CLIENT_EMAIL,
      privateKey: normalizePrivateKey(env.FIREBASE_PRIVATE_KEY),
    };
  }

  if (env.FIRESTORE_EMULATOR_HOST || env.FIREBASE_AUTH_EMULATOR_HOST) {
    return { kind: "emulator" };
  }

  return { kind: "missing" };
};
