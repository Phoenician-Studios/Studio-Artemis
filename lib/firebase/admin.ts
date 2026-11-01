import "server-only";
import {
  applicationDefault,
  cert,
  getApps,
  initializeApp,
  type App,
  type Credential,
} from "firebase-admin/app";
import { getAuth, type Auth } from "firebase-admin/auth";
import { getFirestore, type Firestore } from "firebase-admin/firestore";
import { getServerEnv } from "@/lib/env";
import {
  resolveAdminCredential,
  type AdminCredential,
} from "@/lib/firebase/admin-credential";

// The emulators accept any caller, so they get no credential at all (an
// explicit `credential: undefined` is rejected by initializeApp).
const toCredentialOption = (
  credential: AdminCredential,
): { credential?: Credential } => {
  switch (credential.kind) {
    case "serviceAccount":
      return {
        credential: cert({
          projectId: credential.projectId,
          clientEmail: credential.clientEmail,
          privateKey: credential.privateKey,
        }),
      };
    case "emulator":
      return {};
    case "applicationDefault":
      return { credential: applicationDefault() };
  }
};

// Initialized lazily so `next build` never needs credentials.
const getAdminApp = (): App => {
  const [existingApp] = getApps();
  if (existingApp) {
    return existingApp;
  }

  const env = getServerEnv();

  return initializeApp({
    projectId: env.FIREBASE_PROJECT_ID,
    ...toCredentialOption(resolveAdminCredential(env)),
  });
};

export const getAdminFirestore = (): Firestore => getFirestore(getAdminApp());

export const getAdminAuth = (): Auth => getAuth(getAdminApp());
