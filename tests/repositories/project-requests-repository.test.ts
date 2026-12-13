import { beforeEach, describe, expect, it } from "vitest";
import { getAdminFirestore } from "@/lib/firebase/admin";
import { createProjectRequestsRepository } from "@/lib/repositories/project-requests-repository";
import type { ProjectRequestData } from "@/lib/types/models";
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

beforeEach(clearFirestore);

describe("project requests repository", () => {
  it("creates a request with a generated id", async () => {
    const created = await projectRequests.create(buildRequest());

    expect(created.id).toEqual(expect.any(String));
    expect(await projectRequests.findById(created.id)).toEqual(created);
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
