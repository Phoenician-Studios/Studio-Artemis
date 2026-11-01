import { getServerEnv } from "@/lib/env";

export const clearFirestore = async () => {
  const { FIRESTORE_EMULATOR_HOST, FIREBASE_PROJECT_ID } = getServerEnv();
  if (!FIRESTORE_EMULATOR_HOST) {
    throw new Error("Run emulator tests through `npm run test:rules`.");
  }

  const url = `http://${FIRESTORE_EMULATOR_HOST}/emulator/v1/projects/${FIREBASE_PROJECT_ID}/databases/(default)/documents`;
  const response = await fetch(url, { method: "DELETE" });
  if (!response.ok) {
    throw new Error(`Clearing Firestore failed with ${response.status}.`);
  }
};
