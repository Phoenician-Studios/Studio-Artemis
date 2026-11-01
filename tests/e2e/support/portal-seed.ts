import { getApps, initializeApp } from "firebase-admin/app";
import { getAuth } from "firebase-admin/auth";
import { getFirestore } from "firebase-admin/firestore";
import { emulatorProjectId } from "@/lib/env";

// Seeds the emulators that `npm run test:e2e` starts; never a real project.
const adminApp = () => {
  if (!process.env.FIRESTORE_EMULATOR_HOST) {
    throw new Error("Run e2e tests through `npm run test:e2e`.");
  }
  return getApps()[0] ?? initializeApp({ projectId: emulatorProjectId });
};

export type SeededClient = {
  uid: string;
  email: string;
  password: string;
  company: string;
  paymentDescription: string;
};

const uniqueSuffix = () => `${Date.now()}-${Math.floor(Math.random() * 1e6)}`;

// One account with a project request and a paid deposit. The labels are
// unique per run, so a test can prove another client's data is absent.
export const seedClient = async (name: string): Promise<SeededClient> => {
  const app = adminApp();
  const suffix = uniqueSuffix();
  const email = `${name.toLowerCase()}-${suffix}@example.com`;
  const password = "correct horse battery";
  const company = `${name} Labs ${suffix}`;
  const paymentDescription = `${name} deposit ${suffix}`;

  const { uid } = await getAuth(app).createUser({
    email,
    password,
    displayName: name,
  });
  const db = getFirestore(app);
  const createdAt = new Date();

  await db
    .collection("projectRequests")
    .doc(`req-${suffix}`)
    .set({
      uid,
      services: ["web-app"],
      budget: "10k-25k",
      timeline: "1-3-months",
      name,
      email,
      company,
      problem: `${name} needs a client portal.`,
      status: "quoted",
      createdAt,
    });
  await db
    .collection("payments")
    .doc(`cs_${suffix}`)
    .set({
      uid,
      checkoutSessionId: `cs_${suffix}`,
      invoiceId: null,
      paymentIntentId: `pi_${suffix}`,
      amount: 250000,
      currency: "usd",
      description: paymentDescription,
      status: "paid",
      createdAt,
    });

  return { uid, email, password, company, paymentDescription };
};

export const requestIdOf = async ({ uid }: SeededClient): Promise<string> => {
  const snapshot = await getFirestore(adminApp())
    .collection("projectRequests")
    .where("uid", "==", uid)
    .limit(1)
    .get();
  return snapshot.docs[0].id;
};
