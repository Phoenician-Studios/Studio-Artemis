import { beforeEach, describe, expect, it } from "vitest";
import { getAdminFirestore } from "@/lib/firebase/admin";
import { createUsersRepository } from "@/lib/repositories/users-repository";
import type { User } from "@/lib/types/models";
import { clearFirestore } from "@/tests/support/emulator";

const users = createUsersRepository(getAdminFirestore());

const ada: User = {
  id: "ada-uid",
  email: "ada@example.com",
  displayName: "Ada",
  role: "client",
  stripeCustomerId: null,
  createdAt: new Date("2026-01-02T03:04:05.000Z"),
};

beforeEach(clearFirestore);

describe("users repository", () => {
  it("saves a user under their uid and reads it back with real dates", async () => {
    await users.save(ada);

    const stored = await users.findById(ada.id);

    expect(stored).toEqual(ada);
    expect(stored?.createdAt).toBeInstanceOf(Date);
  });

  it("lists every user, newest first", async () => {
    await users.save(ada);
    await users.save({
      ...ada,
      id: "grace-uid",
      email: "grace@example.com",
      createdAt: new Date("2026-03-01T00:00:00.000Z"),
    });

    expect((await users.listAll()).map(({ id }) => id)).toEqual([
      "grace-uid",
      "ada-uid",
    ]);
  });

  it("lists only admins, newest first", async () => {
    await users.save(ada);
    await users.save({
      ...ada,
      id: "owner-uid",
      email: "owner@example.com",
      role: "admin",
      createdAt: new Date("2026-01-01T00:00:00.000Z"),
    });
    await users.save({
      ...ada,
      id: "grace-uid",
      email: "grace@example.com",
      role: "admin",
      createdAt: new Date("2026-03-01T00:00:00.000Z"),
    });

    expect((await users.listAdmins()).map(({ id }) => id)).toEqual([
      "grace-uid",
      "owner-uid",
    ]);
  });

  it("returns undefined for an unknown uid", async () => {
    expect(await users.findById("missing")).toBeUndefined();
  });

  it("overwrites the profile on a second save", async () => {
    await users.save(ada);
    await users.save({ ...ada, stripeCustomerId: "cus_123" });

    expect((await users.findById(ada.id))?.stripeCustomerId).toBe("cus_123");
  });

  it("rejects invalid data before it reaches Firestore", async () => {
    await expect(users.save({ ...ada, email: "nope" })).rejects.toThrow();
    expect(await users.findById(ada.id)).toBeUndefined();
  });

  it("rejects stored documents that no longer match the schema", async () => {
    await getAdminFirestore()
      .doc(`users/${ada.id}`)
      .set({ email: "ada@example.com", role: "superuser" });

    await expect(users.findById(ada.id)).rejects.toThrow();
  });

  it("finds a user by their Stripe customer id", async () => {
    await users.save({ ...ada, stripeCustomerId: "cus_ada" });
    await users.save({
      ...ada,
      id: "other-uid",
      stripeCustomerId: "cus_other",
    });

    expect((await users.findByStripeCustomerId("cus_ada"))?.id).toBe(ada.id);
    expect(await users.findByStripeCustomerId("cus_missing")).toBeUndefined();
  });

  it("sets the Stripe customer id without touching the rest", async () => {
    await users.save(ada);

    await users.setStripeCustomerId(ada.id, "cus_ada");

    expect(await users.findById(ada.id)).toEqual({
      ...ada,
      stripeCustomerId: "cus_ada",
    });
  });

  it("rejects an empty Stripe customer id", async () => {
    await users.save(ada);

    await expect(users.setStripeCustomerId(ada.id, "")).rejects.toThrow();
  });

  it("sets the role without touching billing fields", async () => {
    await users.save({ ...ada, stripeCustomerId: "cus_ada" });

    await users.setRole(ada.id, "admin");

    expect(await users.findById(ada.id)).toEqual({
      ...ada,
      role: "admin",
      stripeCustomerId: "cus_ada",
    });
  });
});
