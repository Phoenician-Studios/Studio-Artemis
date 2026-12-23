import { beforeEach, describe, expect, it } from "vitest";
import { firstPaymentRequest } from "@/lib/agreements/first-payment";
import { getAdminFirestore } from "@/lib/firebase/admin";
import { createPaymentRequestsRepository } from "@/lib/repositories/payment-requests-repository";
import { createPaymentsRepository } from "@/lib/repositories/payments-repository";
import { createProjectRequestsRepository } from "@/lib/repositories/project-requests-repository";
import { createSubscriptionsRepository } from "@/lib/repositories/subscriptions-repository";
import { createUsersRepository } from "@/lib/repositories/users-repository";
import type { ProjectRequestData } from "@/lib/types/models";
import { aSignature, anAgreement } from "@/tests/support/agreement-fixtures";
import { aPayment, aSubscription } from "@/tests/support/portal-fixtures";
import { clearFirestore } from "@/tests/support/emulator";

const projectRequests = createProjectRequestsRepository(getAdminFirestore());

const buildRequest = (
  overrides: Partial<ProjectRequestData> = {},
): ProjectRequestData => ({
  uid: "client-uid",
  name: "Grace Hopper",
  email: "grace@example.com",
  company: "Navy",
  problem: "We need a new booking site.",
  services: ["web-app"],
  budget: "10k-25k",
  timeline: "1-3-months",
  status: "new",
  createdAt: new Date("2026-03-01T00:00:00.000Z"),
  ...overrides,
});

const storeRecord = (collection: string, { id, ...record }: { id: string }) =>
  getAdminFirestore().collection(collection).doc(id).set(record);

beforeEach(clearFirestore);

describe("project requests repository", () => {
  it("creates a request with a generated id", async () => {
    const created = await projectRequests.create(buildRequest());

    expect(created.id).toEqual(expect.any(String));
    expect(await projectRequests.findById(created.id)).toEqual(created);
  });

  it("moves a guest's request, payments, plan and Stripe customer to their account", async () => {
    const db = getAdminFirestore();
    const guest = await projectRequests.create(buildRequest({ uid: null }));
    await projectRequests.setStripeCustomerId(guest.id, "cus_guest");
    const users = createUsersRepository(db);
    const payments = createPaymentsRepository(db);
    const subscriptions = createSubscriptionsRepository(db);
    const linked = { projectRequestId: guest.id, uid: null };
    await Promise.all([
      db.doc("users/grace-uid").set({
        email: "grace@example.com",
        displayName: "Grace Hopper",
        role: "client",
        stripeCustomerId: null,
        createdAt: new Date("2026-03-01T00:00:00.000Z"),
      }),
      storeRecord("payments", aPayment({ ...linked, id: "pay_1" })),
      storeRecord(
        "payments",
        aPayment({ id: "other", projectRequestId: "other", uid: null }),
      ),
      storeRecord("subscriptions", aSubscription({ ...linked, id: "sub_1" })),
    ]);

    const [found] =
      await projectRequests.listGuestRequestsByEmail("grace@example.com");
    expect(found?.id).toBe(guest.id);
    expect(await projectRequests.assignToAccount(guest.id, "grace-uid")).toBe(
      true,
    );

    expect((await projectRequests.findById(guest.id))?.uid).toBe("grace-uid");
    expect((await payments.findById("pay_1"))?.uid).toBe("grace-uid");
    expect((await payments.findById("other"))?.uid).toBeNull();
    expect((await subscriptions.findById("sub_1"))?.uid).toBe("grace-uid");
    expect((await users.findById("grace-uid"))?.stripeCustomerId).toBe(
      "cus_guest",
    );
  });

  it("claims a payment stored as a guest's after the project was linked", async () => {
    const guest = await projectRequests.create(buildRequest({ uid: null }));
    const payments = createPaymentsRepository(getAdminFirestore());
    const uidOfLatePayment = async () => (await payments.findById("late"))?.uid;
    await storeRecord(
      "payments",
      aPayment({ id: "late", projectRequestId: guest.id, uid: null }),
    );

    await projectRequests.claimGuestRecords(guest.id);
    expect(await uidOfLatePayment()).toBeNull();

    await projectRequests.update(guest.id, (stored) => ({
      ...stored,
      uid: "grace-uid",
    }));
    await projectRequests.claimGuestRecords(guest.id);
    expect(await uidOfLatePayment()).toBe("grace-uid");
  });

  it("never takes a request from the account that has it", async () => {
    const owned = await projectRequests.create(buildRequest());

    expect(
      await projectRequests.listGuestRequestsByEmail("grace@example.com"),
    ).toEqual([]);
    expect(await projectRequests.assignToAccount(owned.id, "mallory")).toBe(
      false,
    );
    expect((await projectRequests.findById(owned.id))?.uid).toBe("client-uid");
  });

  it("stores a signature and its payment request together", async () => {
    const { id } = await projectRequests.create(
      buildRequest({ agreement: anAgreement() }),
    );
    const signed = anAgreement({ signature: aSignature() });
    const paymentRequest = firstPaymentRequest(
      { id, agreement: signed },
      "client-uid",
      new Date("2026-12-02T15:00:00.000Z"),
    );

    await projectRequests.updateWithPaymentRequest(id, (stored) => ({
      request: { ...stored, agreement: signed },
      paymentRequest,
    }));

    expect((await projectRequests.findById(id))?.agreement).toEqual(signed);
    expect(
      await createPaymentRequestsRepository(getAdminFirestore()).findById(
        paymentRequest.id,
      ),
    ).toEqual(paymentRequest);
  });

  it("stores guest requests without a uid and without a website", async () => {
    const created = await projectRequests.create(buildRequest({ uid: null }));

    const stored = await projectRequests.findById(created.id);

    expect(stored?.uid).toBeNull();
    expect(stored?.website).toBeUndefined();
  });

  it("returns undefined for an unknown id", async () => {
    expect(await projectRequests.findById("missing")).toBeUndefined();
  });

  it("lists every request newest first", async () => {
    const older = await projectRequests.create(
      buildRequest({ createdAt: new Date("2026-01-01T00:00:00.000Z") }),
    );
    const newer = await projectRequests.create(
      buildRequest({
        uid: null,
        createdAt: new Date("2026-02-01T00:00:00.000Z"),
      }),
    );

    const listed = await projectRequests.listAll();

    expect(listed.map(({ id }) => id)).toEqual([newer.id, older.id]);
  });

  it("lists only one client's requests, newest first", async () => {
    const first = await projectRequests.create(
      buildRequest({ createdAt: new Date("2026-01-01T00:00:00.000Z") }),
    );
    const second = await projectRequests.create(
      buildRequest({ createdAt: new Date("2026-02-01T00:00:00.000Z") }),
    );
    await projectRequests.create(buildRequest({ uid: "someone-else" }));

    const listed = await projectRequests.listByUid("client-uid");

    expect(listed.map(({ id }) => id)).toEqual([second.id, first.id]);
  });

  it("lists the requests in one status, newest first", async () => {
    const older = await projectRequests.create(
      buildRequest({
        status: "quoted",
        createdAt: new Date("2026-01-01T00:00:00.000Z"),
      }),
    );
    const newer = await projectRequests.create(
      buildRequest({
        status: "quoted",
        createdAt: new Date("2026-02-01T00:00:00.000Z"),
      }),
    );
    await projectRequests.create(buildRequest({ status: "won" }));

    const listed = await projectRequests.listByStatus("quoted");

    expect(listed.map(({ id }) => id)).toEqual([newer.id, older.id]);
  });

  it("saves the Stripe customer billed for a guest request", async () => {
    const created = await projectRequests.create(buildRequest({ uid: null }));

    await projectRequests.setStripeCustomerId(created.id, "cus_guest");

    expect(await projectRequests.findById(created.id)).toEqual({
      ...created,
      stripeCustomerId: "cus_guest",
    });
  });

  it("updates the status", async () => {
    const created = await projectRequests.create(buildRequest());

    await projectRequests.updateStatus(created.id, "quoted");

    expect((await projectRequests.findById(created.id))?.status).toBe("quoted");
  });

  it("rejects an unknown status", async () => {
    const created = await projectRequests.create(buildRequest());

    await expect(
      // @ts-expect-error: guards against untyped callers.
      projectRequests.updateStatus(created.id, "archived"),
    ).rejects.toThrow();
  });

  it("fails to update a request that does not exist", async () => {
    await expect(
      projectRequests.updateStatus("missing", "won"),
    ).rejects.toThrow();
  });

  it("updates a request from its stored state, clearing a dropped website", async () => {
    const created = await projectRequests.create(
      buildRequest({ website: "https://navy.example.com" }),
    );

    const updated = await projectRequests.update(created.id, (stored) => ({
      ...stored,
      company: "US Navy",
      website: undefined,
    }));

    expect(updated?.company).toBe("US Navy");
    const stored = await projectRequests.findById(created.id);
    expect(stored?.company).toBe("US Navy");
    expect(stored?.website).toBeUndefined();
    expect(stored?.email).toBe("grace@example.com");
  });

  it("deletes a request and reports whether there was one", async () => {
    const { id } = await projectRequests.create(buildRequest());

    expect(await projectRequests.delete(id)).toBe(true);
    expect(await projectRequests.findById(id)).toBeUndefined();
    expect(await projectRequests.delete(id)).toBe(false);
  });
});
