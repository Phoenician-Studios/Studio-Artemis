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
});
