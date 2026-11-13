import "server-only";
import { createRemoteJWKSet } from "jose";
import { getServerEnv, type ServerEnv } from "@/lib/env";
import { resolveAdminCredential } from "@/lib/firebase/admin-credential";
import {
  createRestAdminAuth,
  type RestAdminAuth,
  type TokenVerification,
} from "@/lib/firebase/auth-rest";
import {
  createFirestoreClient,
  type FirestoreClient,
} from "@/lib/firebase/firestore-rest";
import {
  createAccessTokenProvider,
  type AccessTokenProvider,
} from "@/lib/firebase/google-access-token";

// Server-side Firebase over REST: firebase-admin does not run on Cloudflare
// Workers (see lib/firebase/firestore-rest.ts). Clients are built per call and
// cheap; the access token and Google's public keys are cached per isolate.

const googleKeySetUrls = {
  idToken:
    "https://www.googleapis.com/service_accounts/v1/jwk/securetoken@system.gserviceaccount.com",
  sessionCookie:
    "https://identitytoolkit.googleapis.com/v1/sessionCookiePublicKeys",
};

// The emulators accept this token as the project owner, bypassing rules.
const authorizeAsEmulatorOwner = async () => "Bearer owner";

let accessTokenProvider: AccessTokenProvider | undefined;
let signedTokenVerification: TokenVerification | undefined;

const authorizeWithServiceAccount = (env: ServerEnv) => {
  const credential = resolveAdminCredential(env);
  if (credential.kind !== "serviceAccount") {
    throw new Error(
      "Firebase server credentials are missing: set FIREBASE_PROJECT_ID, FIREBASE_CLIENT_EMAIL and FIREBASE_PRIVATE_KEY.",
    );
  }
  accessTokenProvider ??= createAccessTokenProvider(credential);
  const provider = accessTokenProvider;
  return async () => `Bearer ${await provider()}`;
};

const getSignedTokenVerification = (): TokenVerification => {
  signedTokenVerification ??= {
    kind: "signed",
    idTokenKeys: createRemoteJWKSet(new URL(googleKeySetUrls.idToken)),
    sessionKeys: createRemoteJWKSet(new URL(googleKeySetUrls.sessionCookie)),
  };
  return signedTokenVerification;
};

export const getAdminFirestore = (): FirestoreClient => {
  const env = getServerEnv();
  const emulatorHost = env.FIRESTORE_EMULATOR_HOST;

  return createFirestoreClient({
    projectId: env.FIREBASE_PROJECT_ID,
    origin: emulatorHost
      ? `http://${emulatorHost}`
      : "https://firestore.googleapis.com",
    authorize: emulatorHost
      ? authorizeAsEmulatorOwner
      : authorizeWithServiceAccount(env),
  });
};

export const getAdminAuth = (): RestAdminAuth => {
  const env = getServerEnv();
  const emulatorHost = env.FIREBASE_AUTH_EMULATOR_HOST;

  if (emulatorHost) {
    return createRestAdminAuth({
      projectId: env.FIREBASE_PROJECT_ID,
      origin: `http://${emulatorHost}/identitytoolkit.googleapis.com`,
      authorize: authorizeAsEmulatorOwner,
      tokenVerification: { kind: "emulator" },
    });
  }

  return createRestAdminAuth({
    projectId: env.FIREBASE_PROJECT_ID,
    origin: "https://identitytoolkit.googleapis.com",
    authorize: authorizeWithServiceAccount(env),
    tokenVerification: getSignedTokenVerification(),
  });
};
