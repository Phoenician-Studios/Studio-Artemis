import { getApp, getApps, initializeApp, type FirebaseApp } from "firebase/app";
import { connectAuthEmulator, getAuth, type Auth } from "firebase/auth";
import { clientEnv } from "@/lib/env";
import { emulatorHosts, usesEmulators } from "@/lib/firebase/emulators";

// The browser only signs users in. Firestore reads and writes go through
// repositories on the server, so the client SDK never opens Firestore.
const getClientApp = (): FirebaseApp => {
  if (getApps().length > 0) {
    return getApp();
  }

  return initializeApp({
    apiKey: clientEnv.NEXT_PUBLIC_FIREBASE_API_KEY,
    authDomain: clientEnv.NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN,
    projectId: clientEnv.NEXT_PUBLIC_FIREBASE_PROJECT_ID,
    storageBucket: clientEnv.NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET,
    messagingSenderId: clientEnv.NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID,
    appId: clientEnv.NEXT_PUBLIC_FIREBASE_APP_ID,
  });
};

export const getClientAuth = (): Auth => {
  const auth = getAuth(getClientApp());
  const needsEmulator =
    usesEmulators(clientEnv.NEXT_PUBLIC_FIREBASE_PROJECT_ID) &&
    !auth.emulatorConfig;

  if (needsEmulator) {
    connectAuthEmulator(auth, `http://${emulatorHosts.auth}`, {
      disableWarnings: true,
    });
  }

  return auth;
};
