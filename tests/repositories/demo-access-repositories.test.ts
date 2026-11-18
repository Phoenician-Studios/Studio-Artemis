import { beforeEach, describe, expect, it } from "vitest";
import { getAdminFirestore } from "@/lib/firebase/admin";
import { createDemoAccessRequestsRepository } from "@/lib/repositories/demo-access-requests-repository";
import {
  createDemoGrantsRepository,
  PhoneCodeUnavailableError,
} from "@/lib/repositories/demo-grants-repository";
import { createUsersRepository } from "@/lib/repositories/users-repository";
import type { DemoAccessRequestData, DemoGrantData } from "@/lib/types/models";
import { clearFirestore } from "@/tests/support/emulator";

const db = getAdminFirestore();
const requests = createDemoAccessRequestsRepository(db);
const grants = createDemoGrantsRepository(db);
const users = createUsersRepository(db);

const buildRequest = (
  overrides: Partial<DemoAccessRequestData> = {},
): DemoAccessRequestData => ({
  name: "Grace Hopper",
  email: "grace@example.com",
  channels: ["chat"],
  status: "pending",
  createdAt: new Date("2026-11-18T10:00:00.000Z"),
  ...overrides,
});

const buildGrant = (overrides: Partial<DemoGrantData> = {}): DemoGrantData => ({
  requestId: "request-1",
  channels: ["chat"],
  mode: "account",
  uid: "user-1",
  expiresAt: new Date("2026-11-25T10:00:00.000Z"),
  minutesBudget: 30,
  minutesUsed: 0,
  createdAt: new Date("2026-11-18T10:00:00.000Z"),
  ...overrides,
});

beforeEach(clearFirestore);

describe("demo access requests repository", () => {
  it("creates a request without the optional fields", async () => {
    const created = await requests.create(buildRequest());

    expect(await requests.findById(created.id)).toEqual(created);
  });

  it("keeps the first request a call makes, even when two land at once", async () => {
    const [first, second] = await Promise.all([
      requests.createForCall(
        "call-1",
        buildRequest({ callId: "call-1", channels: ["chat"] }),
      ),
      requests.createForCall(
        "call-1",
        buildRequest({ callId: "call-1", channels: ["phone"] }),
      ),
    ]);

    expect(second).toEqual(first);
    expect(first.id).toBe("call-1");
    expect(await requests.listRecent()).toEqual([first]);
  });

  it("lists requests newest first", async () => {
    const older = await requests.create(buildRequest());
    const newer = await requests.create(
      buildRequest({ createdAt: new Date("2026-11-19T10:00:00.000Z") }),
    );

    const listed = await requests.listRecent();

    expect(listed.map(({ id }) => id)).toEqual([newer.id, older.id]);
  });

  it("updates the status", async () => {
    const created = await requests.create(buildRequest());

    await requests.updateStatus(created.id, "declined");

    expect((await requests.findById(created.id))?.status).toBe("declined");
  });

  it("refuses a status outside the list", async () => {
    const created = await requests.create(buildRequest());

    await expect(
      requests.updateStatus(created.id, "approved" as "granted"),
    ).rejects.toThrow();
  });
});

describe("demo grants repository", () => {
  it("creates an account grant and a link grant", async () => {
    const account = await grants.create(buildGrant({ phoneCode: "012345" }));
    const link = await grants.create(
      buildGrant({ mode: "link", uid: undefined, tokenHash: "a".repeat(64) }),
    );

    expect(await grants.findById(account.id)).toEqual(account);
    expect(await grants.findById(link.id)).toEqual(link);
  });

  it("finds a link grant by the hash of its token", async () => {
    const link = await grants.create(
      buildGrant({ mode: "link", uid: undefined, tokenHash: "b".repeat(64) }),
    );

    expect(await grants.findByTokenHash("b".repeat(64))).toEqual(link);
    expect(await grants.findByTokenHash("c".repeat(64))).toBeUndefined();
  });

  it("lists a user's grants newest first", async () => {
    const older = await grants.create(buildGrant());
    const newer = await grants.create(
      buildGrant({ createdAt: new Date("2026-11-19T10:00:00.000Z") }),
    );
    await grants.create(buildGrant({ uid: "user-2" }));

    const listed = await grants.listByUid("user-1");

    expect(listed.map(({ id }) => id)).toEqual([newer.id, older.id]);
  });

  it("lists the grants of several requests", async () => {
    const first = await grants.create(buildGrant({ requestId: "request-1" }));
    const second = await grants.create(buildGrant({ requestId: "request-2" }));
    await grants.create(buildGrant({ requestId: "request-3" }));

    const listed = await grants.listByRequestIds(["request-1", "request-2"]);

    expect(listed.map(({ id }) => id).sort()).toEqual(
      [first.id, second.id].sort(),
    );
    expect(await grants.listByRequestIds([])).toEqual([]);
  });

  it("lists more requests than one query can match", async () => {
    const requestIds = Array.from({ length: 35 }, (_, i) => `request-${i}`);
    await grants.create(buildGrant({ requestId: "request-34" }));

    const listed = await grants.listByRequestIds(requestIds);

    expect(listed).toHaveLength(1);
  });

  it("revokes a grant", async () => {
    const grant = await grants.create(buildGrant());
    const revokedAt = new Date("2026-11-20T10:00:00.000Z");

    await grants.revoke(grant.id, revokedAt);

    expect((await grants.findById(grant.id))?.revokedAt).toEqual(revokedAt);
  });
});

describe("users repository", () => {
  it("finds a user by email", async () => {
    const user = {
      id: "user-1",
      email: "grace@example.com",
      displayName: "Grace",
      role: "client" as const,
      stripeCustomerId: null,
      createdAt: new Date("2026-11-01T00:00:00.000Z"),
    };
    await users.save(user);

    expect(await users.findByEmail("grace@example.com")).toEqual(user);
    expect(await users.findByEmail("ada@example.com")).toBeUndefined();
  });
});

describe("demo grants with phone codes", () => {
  const phoneGrant = () => buildGrant({ channels: ["phone"] });
  const codes =
    (...values: string[]) =>
    () =>
      values.shift() ?? "999999";
  const anyFree = () => true;

  it("saves the grant and reserves its code", async () => {
    const grant = await grants.createWithPhoneCode(phoneGrant(), {
      generatePhoneCode: codes("123456"),
      isCodeFree: anyFree,
    });

    expect(grant.phoneCode).toBe("123456");
    expect(await grants.findById(grant.id)).toEqual(grant);
    expect(await grants.listByPhoneCode("123456")).toEqual([grant]);
    const reserved = await db.doc("phoneCodes/123456").get();
    expect(reserved.get("grantId")).toBe(grant.id);
  });

  it("draws again while the code's holder keeps it", async () => {
    const holder = await grants.createWithPhoneCode(phoneGrant(), {
      generatePhoneCode: codes("123456"),
      isCodeFree: anyFree,
    });

    const grant = await grants.createWithPhoneCode(phoneGrant(), {
      generatePhoneCode: codes("123456", "654321"),
      isCodeFree: (current) => current?.id !== holder.id,
    });

    expect(grant.phoneCode).toBe("654321");
  });

  it("hands a code on when its holder no longer needs it", async () => {
    await grants.createWithPhoneCode(phoneGrant(), {
      generatePhoneCode: codes("123456"),
      isCodeFree: anyFree,
    });

    const grant = await grants.createWithPhoneCode(phoneGrant(), {
      generatePhoneCode: codes("123456"),
      isCodeFree: anyFree,
    });

    expect(grant.phoneCode).toBe("123456");
    const reserved = await db.doc("phoneCodes/123456").get();
    expect(reserved.get("grantId")).toBe(grant.id);
  });

  it("never gives two grants created at once the same code", async () => {
    const created = await Promise.all(
      [1, 2].map(() =>
        grants.createWithPhoneCode(phoneGrant(), {
          generatePhoneCode: codes("123456", "654321"),
          isCodeFree: (holder) => holder === undefined,
        }),
      ),
    );

    expect(new Set(created.map(({ phoneCode }) => phoneCode)).size).toBe(2);
  });

  it("gives up when no free code turns up", async () => {
    await grants.createWithPhoneCode(phoneGrant(), {
      generatePhoneCode: codes("123456"),
      isCodeFree: anyFree,
    });

    await expect(
      grants.createWithPhoneCode(phoneGrant(), {
        generatePhoneCode: () => "123456",
        isCodeFree: () => false,
      }),
    ).rejects.toThrow(PhoneCodeUnavailableError);
  });
});
