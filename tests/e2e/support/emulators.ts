import { emulatorProjectId } from "@/lib/env";

// Seeds the emulators over their REST APIs. `firebase emulators:exec` sets
// the hosts; the fallbacks match firebase.json for a hand-started suite.
const authHost = process.env.FIREBASE_AUTH_EMULATOR_HOST ?? "127.0.0.1:9399";
const firestoreHost = process.env.FIRESTORE_EMULATOR_HOST ?? "127.0.0.1:8380";
// The emulators accept "owner" as an admin credential.
const asOwner = { Authorization: "Bearer owner" };

const post = async (url: string, body: unknown, headers = {}) => {
  const response = await fetch(url, {
    method: "POST",
    headers: { "Content-Type": "application/json", ...headers },
    body: JSON.stringify(body),
  });
  if (!response.ok) {
    throw new Error(`${url} failed: ${await response.text()}`);
  }
  return response.json();
};

export type Account = { name: string; email: string; password: string };

export const newAccount = (name: string): Account => ({
  name,
  email: `e2e-${Date.now()}-${Math.floor(Math.random() * 1e6)}@example.com`,
  password: "correct horse battery",
});

export const createAdminAccount = async (account: Account) => {
  const { localId } = await post(
    `http://${authHost}/identitytoolkit.googleapis.com/v1/accounts:signUp?key=demo-api-key`,
    { email: account.email, password: account.password },
  );
  await post(
    `http://${authHost}/identitytoolkit.googleapis.com/v1/projects/${emulatorProjectId}/accounts:update`,
    { localId, customAttributes: JSON.stringify({ admin: true }) },
    asOwner,
  );
};

type GuestRequest = { id: string; name: string; email: string };

export const seedGuestProjectRequest = async ({
  id,
  name,
  email,
}: GuestRequest) => {
  const text = (value: string) => ({ stringValue: value });
  await post(
    `http://${firestoreHost}/v1/projects/${emulatorProjectId}/databases/(default)/documents/projectRequests?documentId=${id}`,
    {
      fields: {
        uid: { nullValue: null },
        name: text(name),
        email: text(email),
        company: text("Hopper Logistics"),
        problem: text("Our booking calls go to voicemail after hours."),
        services: { arrayValue: { values: [text("web-app")] } },
        budget: text("10k-25k"),
        timeline: text("1-3-months"),
        status: text("new"),
        createdAt: { timestampValue: new Date().toISOString() },
      },
    },
    asOwner,
  );
};
