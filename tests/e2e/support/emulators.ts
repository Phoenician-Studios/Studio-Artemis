import { createHash } from "node:crypto";
import { getApps, initializeApp } from "firebase-admin/app";
import { getAuth } from "firebase-admin/auth";
import { getFirestore } from "firebase-admin/firestore";
import { z } from "zod";
import { emulatorProjectId, getServerEnv } from "@/lib/env";
import type { WorkItemData } from "@/lib/types/models";
import { testPassword, uniqueSuffix, type Account } from "./accounts";

// Seeds and reads the emulators that `npm run test:e2e` starts; never a real
// project.
const adminApp = () => {
  if (!getServerEnv().FIRESTORE_EMULATOR_HOST) {
    throw new Error("Run e2e tests through `npm run test:e2e`.");
  }
  return getApps()[0] ?? initializeApp({ projectId: emulatorProjectId });
};

const auth = () => getAuth(adminApp());
const db = () => getFirestore(adminApp());

export const createAdminAccount = async ({
  name,
  email,
  password,
}: Account) => {
  const { uid } = await auth().createUser({
    email,
    password,
    displayName: name,
  });
  await auth().setCustomUserClaims(uid, { admin: true });
};

// What clicking the link in the verification email does.
export const verifyEmail = async (email: string) => {
  const { uid } = await auth().getUserByEmail(email);
  await auth().updateUser(uid, { emailVerified: true });
};

const emulatorEmailsSchema = z.object({
  oobCodes: z.array(z.object({ email: z.string(), requestType: z.string() })),
});

type EmailKind = "PASSWORD_RESET" | "VERIFY_EMAIL";

// The auth emulator keeps every email it would have sent; this lists the
// links of one kind it holds for an address.
const findEmails = async (email: string, kind: EmailKind) => {
  const host = getServerEnv().FIREBASE_AUTH_EMULATOR_HOST;
  if (!host) throw new Error("Run e2e tests through `npm run test:e2e`.");
  const response = await fetch(
    `http://${host}/emulator/v1/projects/${emulatorProjectId}/oobCodes`,
  );
  if (!response.ok) {
    throw new Error(`The auth emulator answered ${response.status}.`);
  }
  const { oobCodes } = emulatorEmailsSchema.parse(await response.json());
  return oobCodes.filter(
    (code) => code.email === email && code.requestType === kind,
  );
};

export const findPasswordResetEmails = (email: string) =>
  findEmails(email, "PASSWORD_RESET");

export const findVerificationEmails = (email: string) =>
  findEmails(email, "VERIFY_EMAIL");

type GuestRequest = { id: string; name: string; email: string };

export const seedGuestProjectRequest = async ({
  id,
  name,
  email,
}: GuestRequest) => {
  await db()
    .collection("projectRequests")
    .doc(id)
    .set({
      uid: null,
      name,
      email,
      company: "Hopper Logistics",
      problem: "Our booking calls go to voicemail after hours.",
      services: ["web-app"],
      budget: "10k-25k",
      timeline: "1-3-months",
      status: "new",
      createdAt: new Date(),
    });
};

export const findProjectRequestsByEmail = async (email: string) => {
  const snapshot = await db()
    .collection("projectRequests")
    .where("email", "==", email)
    .get();
  return snapshot.docs.map((doc) => doc.data());
};

export type SeededClient = {
  uid: string;
  requestId: string;
  email: string;
  company: string;
  paymentId: string;
  paymentDescription: string;
};

// One account with a project request and a paid deposit. The labels are
// unique per run, so a test can prove another client's data is absent.
export const seedClient = async (name: string): Promise<SeededClient> => {
  const suffix = uniqueSuffix();
  const email = `${name.toLowerCase()}-${suffix}@example.com`;
  const company = `${name} Labs ${suffix}`;
  const paymentDescription = `${name} deposit ${suffix}`;
  const requestId = `req-${suffix}`;
  const createdAt = new Date();

  const { uid } = await auth().createUser({
    email,
    password: testPassword,
    displayName: name,
    emailVerified: true,
  });
  await db()
    .collection("projectRequests")
    .doc(requestId)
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
  await db()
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

  return {
    uid,
    requestId,
    email,
    company,
    paymentId: `cs_${suffix}`,
    paymentDescription,
  };
};

const oneMonthMs = 30 * 24 * 60 * 60 * 1000;

export const e2eCustomPlan = { name: "Website care", monthlyAmount: 8000 };

// A seeded client who has started a custom monthly plan, so they have a
// Stripe customer whose invoices the fake Stripe server lists.
export const seedBilledClient = async (name: string): Promise<SeededClient> => {
  const client = await seedClient(name);
  const createdAt = new Date();
  // Whole seconds, as Stripe keeps time. The id carries the date, so the fake
  // Stripe server answers with the same one.
  const periodEndSeconds = Math.floor(
    (createdAt.getTime() + oneMonthMs) / 1000,
  );
  const subscriptionId = `sub_${client.uid}__${periodEndSeconds}`;
  await db()
    .collection("users")
    .doc(client.uid)
    .set({
      email: client.email,
      displayName: name,
      role: "client",
      stripeCustomerId: `cus_e2e_${client.uid}`,
      createdAt,
    });
  await db()
    .collection("subscriptions")
    .doc(subscriptionId)
    .set({
      uid: client.uid,
      stripeSubscriptionId: subscriptionId,
      plan: "custom",
      name: e2eCustomPlan.name,
      status: "active",
      currentPeriodEnd: new Date(periodEndSeconds * 1000),
      monthlyAmount: e2eCustomPlan.monthlyAmount,
      lastEventAt: createdAt,
    });
  return client;
};

// A running custom plan set up from a guest's request, as the webhook stores
// it before the client has an account.
export const seedGuestCustomPlan = async (projectRequestId: string) => {
  const id = `sub_e2e_${projectRequestId}`;
  const createdAt = new Date();
  await db()
    .collection("subscriptions")
    .doc(id)
    .set({
      uid: null,
      projectRequestId,
      stripeSubscriptionId: id,
      plan: "custom",
      name: e2eCustomPlan.name,
      status: "active",
      currentPeriodEnd: new Date(createdAt.getTime() + oneMonthMs),
      monthlyAmount: e2eCustomPlan.monthlyAmount,
      lastEventAt: createdAt,
    });
};

export const e2ePaymentRequestItems = [
  { description: "Homepage design", amount: 120000 },
  { description: "Booking integration", amount: 80000 },
];

type SeededPaymentRequest = {
  uid: string;
  status?: "open" | "paid";
  // The client's work items the request bills.
  workItemIds?: string[];
};

// An itemised request as the admin's dialog stores it, or as the webhook
// leaves it once paid. Returns its id.
export const seedPaymentRequest = async ({
  uid,
  status = "open",
  workItemIds,
}: SeededPaymentRequest): Promise<string> => {
  const createdAt = new Date();
  const document = db().collection("paymentRequests").doc();
  await document.set({
    uid,
    items: e2ePaymentRequestItems,
    amount: 200000,
    currency: "usd",
    note: "Due before we start the build.",
    status,
    createdAt,
    ...(workItemIds && { workItemIds }),
    ...(status === "paid" && {
      checkoutSessionId: `cs_e2e_${document.id}`,
      paidAt: createdAt,
    }),
  });
  return document.id;
};

type SeededWorkItem = Pick<WorkItemData, "uid" | "change"> &
  Partial<
    Pick<
      WorkItemData,
      "order" | "priority" | "kind" | "status" | "where" | "doneWhen"
    >
  >;

// One item on a client's list, as an admin would add it. Returns its id.
export const seedWorkItem = async (item: SeededWorkItem): Promise<string> => {
  const createdAt = new Date();
  const document = await db()
    .collection("workItems")
    .add({
      order: 1,
      priority: "quick_win",
      kind: "content",
      status: "in_progress",
      where: "Home + Services",
      doneWhen: "New photo shows on phones.",
      source: "admin",
      createdBy: item.uid,
      createdAt,
      updatedAt: createdAt,
      ...item,
    });
  return document.id;
};

type SeededCall = { id: string; callerName: string };

// An ended browser call with a booking, as the receptionist would save it.
export const seedReceptionistCall = async ({ id, callerName }: SeededCall) => {
  const startedAt = new Date();
  await db()
    .collection("receptionistCalls")
    .doc(id)
    .set({
      channel: "browser",
      transcript: [
        {
          role: "receptionist",
          text: "Hi, thanks for calling Studio Artemis.",
          at: startedAt,
        },
        { role: "caller", text: "Can I book a discovery call?", at: startedAt },
        {
          role: "receptionist",
          text: "You're all set for Friday morning.",
          at: startedAt,
        },
      ],
      turnCount: 1,
      lead: {
        name: callerName,
        email: "caller@example.com",
        need: "A booking website",
        preferredTime: "Friday morning",
        kind: "booking",
      },
      summary: `${callerName} booked a discovery call about a booking website.`,
      status: "ended",
      startedAt,
      endedAt: startedAt,
    });
};

type SeededDemoRequest = {
  name: string;
  email: string;
  channels?: readonly ("phone" | "chat")[];
};

// A pending request for the phone and chat demo, as the form saves it.
export const seedDemoAccessRequest = async ({
  name,
  email,
  channels = ["chat"],
}: SeededDemoRequest): Promise<string> => {
  const document = db().collection("demoAccessRequests").doc();
  await document.set({
    name,
    email,
    channels,
    status: "pending",
    createdAt: new Date(),
  });
  return document.id;
};

type SeededGrant = {
  minutesBudget?: number;
  minutesUsed?: number;
  channels?: readonly ("phone" | "chat")[];
  // Only for grants with the phone demo.
  phoneCode?: string;
};

const seedGrant = async (
  access:
    { mode: "link"; tokenHash: string } | { mode: "account"; uid: string },
  {
    minutesBudget = 30,
    minutesUsed = 0,
    channels = ["chat"],
    phoneCode,
  }: SeededGrant = {},
): Promise<string> => {
  const requestId = await seedDemoAccessRequest({
    name: "Demo Holder",
    email: `demo-${uniqueSuffix()}@example.com`,
  });
  const createdAt = new Date();
  const document = await db()
    .collection("demoGrants")
    .add({
      requestId,
      channels,
      ...(phoneCode && { phoneCode }),
      ...access,
      expiresAt: new Date(createdAt.getTime() + 7 * 24 * 60 * 60 * 1000),
      minutesBudget,
      minutesUsed,
      createdAt,
    });
  return document.id;
};

// An active link grant, for the chat demo unless `grant` says otherwise; the
// page only ever sees `token`.
export const seedDemoLinkGrant = (token: string, grant?: SeededGrant) =>
  seedGrant(
    {
      mode: "link",
      tokenHash: createHash("sha256").update(token).digest("hex"),
    },
    grant,
  );

// An active grant unlocked on the account that signs in with `email`.
export const seedDemoAccountGrant = async (
  email: string,
  grant?: SeededGrant,
) => {
  const { uid } = await auth().getUserByEmail(email);
  return seedGrant({ mode: "account", uid }, grant);
};

export const revokeDemoGrant = async (grantId: string) => {
  await db()
    .collection("demoGrants")
    .doc(grantId)
    .update({ revokedAt: new Date() });
};

export const findDemoGrantMinutesUsed = async (
  grantId: string,
): Promise<number> => {
  const snapshot = await db().collection("demoGrants").doc(grantId).get();
  return Number(snapshot.get("minutesUsed"));
};

type GrantCall = {
  channel: string;
  status: string;
  summary?: string;
  transcript: { role: string; text: string }[];
};

// The receptionist calls made under a grant, as stored.
export const findReceptionistCallsForGrant = async (
  grantId: string,
): Promise<GrantCall[]> => {
  const snapshot = await db()
    .collection("receptionistCalls")
    .where("grantId", "==", grantId)
    .get();
  return snapshot.docs.map((document) => document.data() as GrantCall);
};

type SeededSubscriptionRequest = {
  uid: string;
  status?: "open" | "paid";
};

// A monthly plan as the admin's dialog stores it, or as the webhook leaves it
// once the subscription runs. Returns its id.
export const seedSubscriptionRequest = async ({
  uid,
  status = "open",
}: SeededSubscriptionRequest): Promise<string> => {
  const createdAt = new Date();
  const document = db().collection("subscriptionRequests").doc();
  await document.set({
    uid,
    planName: "Website care",
    monthlyAmount: 4900,
    currency: "usd",
    status,
    createdAt,
    ...(status === "paid" && {
      subscriptionId: `sub_e2e_${document.id}`,
      paidAt: createdAt,
    }),
  });
  return document.id;
};

// What the webhook does once a plan request's subscription is running: the
// request is paid and the plan is stored.
export const settleSubscriptionRequest = async ({
  uid,
  subscriptionRequestId,
  planName,
}: {
  uid: string;
  subscriptionRequestId: string;
  planName: string;
}) => {
  const settledAt = new Date();
  const subscriptionId = `sub_e2e_${subscriptionRequestId}`;
  await db()
    .collection("subscriptionRequests")
    .doc(subscriptionRequestId)
    .update({
      status: "paid",
      subscriptionId,
      paidAt: settledAt,
    });
  await db()
    .collection("subscriptions")
    .doc(subscriptionId)
    .set({
      uid,
      stripeSubscriptionId: subscriptionId,
      plan: "custom",
      name: planName,
      status: "active",
      currentPeriodEnd: new Date(settledAt.getTime() + oneMonthMs),
      monthlyAmount: 4900,
      autoPay: true,
      lastEventAt: settledAt,
    });
};
