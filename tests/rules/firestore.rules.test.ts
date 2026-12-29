import { readFileSync } from "node:fs";
import {
  assertFails,
  assertSucceeds,
  initializeTestEnvironment,
  type RulesTestEnvironment,
} from "@firebase/rules-unit-testing";
import { afterAll, beforeAll, beforeEach, describe, it } from "vitest";
import { emulatorProjectId } from "@/lib/env";

const ownerUid = "owner-uid";
const otherUid = "other-uid";
const adminUid = "admin-uid";

let testEnv: RulesTestEnvironment;

// The test contexts hand out the compat (namespaced) Firestore API.
type ClientFirestore = ReturnType<
  ReturnType<RulesTestEnvironment["unauthenticatedContext"]>["firestore"]
>;

const asOwner = (): ClientFirestore =>
  testEnv.authenticatedContext(ownerUid).firestore();
const asOtherUser = (): ClientFirestore =>
  testEnv.authenticatedContext(otherUid).firestore();
const asAdmin = (): ClientFirestore =>
  testEnv.authenticatedContext(adminUid, { admin: true }).firestore();
const asAnonymous = (): ClientFirestore =>
  testEnv.unauthenticatedContext().firestore();

const seed = async (path: string, data: Record<string, unknown>) => {
  await testEnv.withSecurityRulesDisabled(async (context) => {
    await context.firestore().doc(path).set(data);
  });
};

beforeAll(async () => {
  testEnv = await initializeTestEnvironment({
    projectId: emulatorProjectId,
    firestore: { rules: readFileSync("firestore.rules", "utf8") },
  });
});

beforeEach(async () => {
  await testEnv.clearFirestore();
});

afterAll(async () => {
  await testEnv.cleanup();
});

describe("users", () => {
  const ownerPath = `users/${ownerUid}`;

  beforeEach(async () => {
    await seed(ownerPath, { email: "owner@example.com", role: "client" });
  });

  it("lets a user read their own profile", async () => {
    await assertSucceeds(asOwner().doc(ownerPath).get());
  });

  it("hides a profile from other users and anonymous visitors", async () => {
    await assertFails(asOtherUser().doc(ownerPath).get());
    await assertFails(asAnonymous().doc(ownerPath).get());
  });

  it("lets an admin read any profile and list all of them", async () => {
    await assertSucceeds(asAdmin().doc(ownerPath).get());
    await assertSucceeds(asAdmin().collection("users").get());
  });

  it("denies listing every profile to non-admins", async () => {
    await assertFails(asOwner().collection("users").get());
  });

  it("denies all client writes, even for the owner and admins", async () => {
    await assertFails(asOwner().doc(ownerPath).set({ role: "admin" }));
    await assertFails(asOwner().doc(ownerPath).update({ role: "admin" }));
    await assertFails(asOwner().doc(ownerPath).delete());
    await assertFails(asAdmin().doc(`users/${otherUid}`).set({}));
  });
});

describe.each([
  "projectRequests",
  "payments",
  "paymentRequests",
  "subscriptionRequests",
  "subscriptions",
  "workItems",
])("%s", (collectionName) => {
  const ownedPath = `${collectionName}/owned`;
  const otherPath = `${collectionName}/other`;

  beforeEach(async () => {
    await seed(ownedPath, { uid: ownerUid });
    await seed(otherPath, { uid: otherUid });
  });

  it("lets an owner read their own document", async () => {
    await assertSucceeds(asOwner().doc(ownedPath).get());
  });

  it("lets an owner list documents filtered to their uid", async () => {
    const ownDocs = asOwner()
      .collection(collectionName)
      .where("uid", "==", ownerUid);

    await assertSucceeds(ownDocs.get());
  });

  it("hides other users' documents", async () => {
    await assertFails(asOwner().doc(otherPath).get());
    await assertFails(asOwner().collection(collectionName).get());
  });

  it("hides every document from anonymous visitors", async () => {
    await assertFails(asAnonymous().doc(ownedPath).get());
    await assertFails(asAnonymous().collection(collectionName).get());
  });

  it("shows a document without an owner, like a guest's, only to admins", async () => {
    const guestPath = `${collectionName}/guest`;
    await seed(guestPath, { uid: null });

    await assertFails(asOwner().doc(guestPath).get());
    await assertSucceeds(asAdmin().doc(guestPath).get());
  });

  it("lets an admin read and list every document", async () => {
    await assertSucceeds(asAdmin().doc(otherPath).get());
    await assertSucceeds(asAdmin().collection(collectionName).get());
  });

  it("denies all client writes, even for the owner and admins", async () => {
    await assertFails(
      asOwner().doc(`${collectionName}/new`).set({ uid: ownerUid }),
    );
    await assertFails(asOwner().doc(ownedPath).update({ uid: otherUid }));
    await assertFails(asOwner().doc(ownedPath).delete());
    await assertFails(
      asAdmin().doc(`${collectionName}/new`).set({ uid: adminUid }),
    );
    await assertFails(asAdmin().doc(otherPath).delete());
  });
});

describe("unknown collections", () => {
  it("denies every read and write", async () => {
    await seed("secrets/one", { value: 1 });

    await assertFails(asAdmin().doc("secrets/one").get());
    await assertFails(asAdmin().doc("secrets/two").set({ value: 2 }));
  });
});

describe("stripeEvents", () => {
  it("stays server-only, even for admins", async () => {
    await seed("stripeEvents/evt_1", { type: "invoice.paid" });

    await assertFails(asAdmin().doc("stripeEvents/evt_1").get());
    await assertFails(asAdmin().collection("stripeEvents").get());
    await assertFails(asOwner().doc("stripeEvents/evt_2").set({}));
  });
});

describe("receptionistCalls", () => {
  const callPath = "receptionistCalls/call-1";

  beforeEach(async () => {
    await seed(callPath, { channel: "browser", status: "active" });
  });

  it("lets an admin read and list calls", async () => {
    await assertSucceeds(asAdmin().doc(callPath).get());
    await assertSucceeds(asAdmin().collection("receptionistCalls").get());
  });

  it("hides calls from signed-in clients and anonymous visitors", async () => {
    await assertFails(asOwner().doc(callPath).get());
    await assertFails(asOwner().collection("receptionistCalls").get());
    await assertFails(asAnonymous().doc(callPath).get());
  });

  it("denies all client writes, even for admins", async () => {
    await assertFails(
      asAnonymous().doc("receptionistCalls/new").set({ status: "active" }),
    );
    await assertFails(asAnonymous().doc(callPath).update({ turnCount: 99 }));
    await assertFails(
      asAdmin().doc("receptionistCalls/new").set({ status: "active" }),
    );
    await assertFails(asAdmin().doc(callPath).delete());
  });
});

describe("demoAccessRequests", () => {
  const requestPath = "demoAccessRequests/request-1";

  beforeEach(async () => {
    await seed(requestPath, { uid: ownerUid, status: "pending" });
  });

  it("lets an admin read and list requests", async () => {
    await assertSucceeds(asAdmin().doc(requestPath).get());
    await assertSucceeds(asAdmin().collection("demoAccessRequests").get());
  });

  it("hides requests from everyone else, even the requester", async () => {
    await assertFails(asOwner().doc(requestPath).get());
    await assertFails(
      asOwner()
        .collection("demoAccessRequests")
        .where("uid", "==", ownerUid)
        .get(),
    );
    await assertFails(asAnonymous().doc(requestPath).get());
  });

  it("denies all client writes, even for admins", async () => {
    await assertFails(
      asAnonymous().doc("demoAccessRequests/new").set({ status: "pending" }),
    );
    await assertFails(asOwner().doc(requestPath).update({ status: "granted" }));
    await assertFails(asAdmin().doc(requestPath).update({ status: "granted" }));
    await assertFails(asAdmin().doc(requestPath).delete());
  });
});

describe("demoGrants", () => {
  const accountGrantPath = "demoGrants/account";
  const linkGrantPath = "demoGrants/link";

  beforeEach(async () => {
    await seed(accountGrantPath, { mode: "account", uid: ownerUid });
    await seed(linkGrantPath, { mode: "link", tokenHash: "a".repeat(64) });
  });

  it("lets a user read their own account grants", async () => {
    await assertSucceeds(asOwner().doc(accountGrantPath).get());
    await assertSucceeds(
      asOwner().collection("demoGrants").where("uid", "==", ownerUid).get(),
    );
  });

  it("hides other grants, including every link grant", async () => {
    await assertFails(asOtherUser().doc(accountGrantPath).get());
    await assertFails(asOwner().doc(linkGrantPath).get());
    await assertFails(asOwner().collection("demoGrants").get());
    await assertFails(asAnonymous().doc(linkGrantPath).get());
    await assertFails(
      asAnonymous()
        .collection("demoGrants")
        .where("tokenHash", "==", "a".repeat(64))
        .get(),
    );
  });

  it("lets an admin read and list every grant", async () => {
    await assertSucceeds(asAdmin().doc(linkGrantPath).get());
    await assertSucceeds(asAdmin().collection("demoGrants").get());
  });

  it("denies all client writes, even for the grantee and admins", async () => {
    await assertFails(
      asOwner().doc(accountGrantPath).update({ minutesBudget: 999 }),
    );
    await assertFails(asOwner().doc("demoGrants/new").set({ uid: ownerUid }));
    await assertFails(asAdmin().doc(linkGrantPath).update({ revokedAt: null }));
    await assertFails(asAdmin().doc(accountGrantPath).delete());
  });
});

describe("unclaimed project requests", () => {
  it("are readable only by admins", async () => {
    await seed("projectRequests/guest", { uid: null });

    await assertFails(asOwner().doc("projectRequests/guest").get());
    await assertSucceeds(asAdmin().doc("projectRequests/guest").get());
  });
});

describe("payments requested for a guest's project request", () => {
  it("are readable only by admins", async () => {
    await seed("payments/cs_guest", {
      uid: null,
      projectRequestId: "guest",
      status: "pending",
    });

    await assertFails(asOwner().doc("payments/cs_guest").get());
    await assertFails(
      asOwner()
        .collection("payments")
        .where("projectRequestId", "==", "guest")
        .get(),
    );
    await assertFails(asAnonymous().doc("payments/cs_guest").get());
    await assertSucceeds(asAdmin().doc("payments/cs_guest").get());
  });
});

// An admin records these through the server; no client, admin included,
// writes them from the browser.
describe("payments the studio recorded", () => {
  it("are readable by their client and admins, and writable by neither", async () => {
    const path = "payments/manual_1";
    await seed(path, { uid: ownerUid, source: "manual", status: "paid" });

    await assertSucceeds(asOwner().doc(path).get());
    await assertFails(asOtherUser().doc(path).get());
    await assertSucceeds(asAdmin().doc(path).get());
    await assertFails(asOwner().doc(path).update({ amount: 1 }));
    await assertFails(asAdmin().doc(path).update({ amount: 1 }));
    await assertFails(asAdmin().doc(path).delete());
    await assertFails(
      asAdmin()
        .doc("payments/manual_2")
        .set({ uid: ownerUid, source: "manual" }),
    );
  });
});

// Only the server reads and writes what each chat has charged to its grant.
describe("demoChatUsage", () => {
  const usagePath = "demoChatUsage/call-1";

  beforeEach(async () => {
    await seed(usagePath, { grantId: "account", minutes: 1 });
  });

  it("hides usage from everyone, even admins", async () => {
    await assertFails(asAdmin().doc(usagePath).get());
    await assertFails(asOwner().doc(usagePath).get());
    await assertFails(asAnonymous().collection("demoChatUsage").get());
  });

  it("denies all client writes", async () => {
    await assertFails(asOwner().doc(usagePath).update({ minutes: 0 }));
    await assertFails(asAdmin().doc(usagePath).delete());
  });
});

// Phone demo state (which grant holds each code, and each Twilio call's
// progress) and rate limits. Only the server reads or writes them.
describe.each([
  ["phoneCodes", "phoneCodes/123456", { grantId: "account" }],
  [
    "demoPhoneCalls",
    `demoPhoneCalls/CA${"0".repeat(32)}`,
    { grantId: "account", callId: "call-1", codeAttempts: 1, silences: 0 },
  ],
  ["rateLimits", "rateLimits/contact-hash", { hits: [] }],
])("%s", (collection, path, data) => {
  beforeEach(async () => {
    await seed(path, data);
  });

  it("hides every document from everyone, even admins", async () => {
    await assertFails(asAdmin().doc(path).get());
    await assertFails(asOwner().doc(path).get());
    await assertFails(asAnonymous().collection(collection).get());
  });

  it("denies all client writes", async () => {
    await assertFails(asOwner().doc(path).set({ grantId: "mine" }));
    await assertFails(asAdmin().doc(path).delete());
  });
});
