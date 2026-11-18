import { createHash } from "node:crypto";
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { z } from "zod";
import {
  DemoAccountNotFoundError,
  DemoGrantNotFoundError,
  DemoRequestNotFoundError,
  DemoRequestNotPendingError,
  DemoRequestRateLimitError,
} from "@/lib/services/demo-access-errors";
import type { PhoneCodeAllocation } from "@/lib/repositories/demo-grants-repository";
import { createDemoAccessService } from "@/lib/services/demo-access-service";
import type { RateLimiter } from "@/lib/services/rate-limiter";
import type {
  DemoAccessRequest,
  DemoAccessRequestData,
  DemoGrant,
  DemoGrantData,
  User,
} from "@/lib/types/models";
import {
  demoAccessRequestSchema,
  demoGrantSchema,
} from "@/lib/validation/demo-access";

const now = new Date("2026-11-18T10:00:00.000Z");
const token = "T".repeat(43);
const sha256 = (value: string) =>
  createHash("sha256").update(value).digest("hex");

const inMemoryRequests = () => {
  const stored = new Map<string, DemoAccessRequest>();
  let nextId = 1;
  return {
    stored,
    create: vi.fn(async (data: z.input<typeof demoAccessRequestSchema>) => {
      const request = {
        ...demoAccessRequestSchema.parse(data),
        id: `request-${nextId++}`,
      };
      stored.set(request.id, request);
      return request;
    }),
    findById: vi.fn(async (id: string) => stored.get(id)),
    // Keyed by the call; the first request for a call wins.
    createForCall: vi.fn(
      async (callId: string, data: z.input<typeof demoAccessRequestSchema>) => {
        const existing = stored.get(callId);
        if (existing) return existing;
        const request = { ...demoAccessRequestSchema.parse(data), id: callId };
        stored.set(callId, request);
        return request;
      },
    ),
    listRecent: vi.fn(async () => [...stored.values()].reverse()),
    updateStatus: vi.fn(
      async (id: string, status: DemoAccessRequest["status"]) => {
        const request = stored.get(id);
        if (request) stored.set(id, { ...request, status });
      },
    ),
  };
};

const inMemoryGrants = () => {
  const stored = new Map<string, DemoGrant>();
  let nextId = 1;
  return {
    stored,
    create: vi.fn(async (data: DemoGrantData) => {
      const grant = { ...demoGrantSchema.parse(data), id: `grant-${nextId++}` };
      stored.set(grant.id, grant);
      return grant;
    }),
    findById: vi.fn(async (id: string) => stored.get(id)),
    findByTokenHash: vi.fn(async (hash: string) =>
      [...stored.values()].find((grant) => grant.tokenHash === hash),
    ),
    listByUid: vi.fn(async (uid: string) =>
      [...stored.values()].filter((grant) => grant.uid === uid).reverse(),
    ),
    listByRequestIds: vi.fn(async (ids: readonly string[]) =>
      [...stored.values()].filter((grant) => ids.includes(grant.requestId)),
    ),
    revoke: vi.fn(async (id: string, revokedAt: Date) => {
      const grant = stored.get(id);
      if (grant) stored.set(id, { ...grant, revokedAt });
    }),
    // Like the Firestore transaction: draws codes until one is free.
    createWithPhoneCode: vi.fn(
      async (
        data: Omit<DemoGrantData, "phoneCode">,
        { generatePhoneCode, isCodeFree }: PhoneCodeAllocation,
      ) => {
        const holderOf = (code: string) =>
          [...stored.values()].find((grant) => grant.phoneCode === code);
        let phoneCode = generatePhoneCode();
        while (!isCodeFree(holderOf(phoneCode)))
          phoneCode = generatePhoneCode();
        const grant = {
          ...demoGrantSchema.parse({ ...data, phoneCode }),
          id: `grant-${nextId++}`,
        };
        stored.set(grant.id, grant);
        return grant;
      },
    ),
    listByPhoneCode: vi.fn(async (code: string) =>
      [...stored.values()].filter((grant) => grant.phoneCode === code),
    ),
  };
};

const grace: User = {
  id: "grace-uid",
  email: "grace@example.com",
  displayName: "Grace",
  role: "client",
  stripeCustomerId: null,
  createdAt: new Date("2026-11-01T00:00:00.000Z"),
};

const allowAll: RateLimiter = { tryConsume: async () => true };
const denyAll: RateLimiter = { tryConsume: async () => false };

const setup = ({
  rateLimiter = allowAll,
  phoneCodes = ["042137"],
}: { rateLimiter?: RateLimiter; phoneCodes?: string[] } = {}) => {
  const requests = inMemoryRequests();
  const grants = inMemoryGrants();
  const users = {
    findByEmail: vi.fn(async (email: string) =>
      email === grace.email ? grace : undefined,
    ),
  };
  let clock = now;
  let nextPhoneCode = 500_000;
  const service = createDemoAccessService({
    requests,
    grants,
    users,
    rateLimiter,
    now: () => clock,
    generateToken: () => token,
    generatePhoneCode: () =>
      phoneCodes.shift() ?? String(nextPhoneCode++).padStart(6, "0"),
    siteUrl: "https://studioartemis.io",
  });
  const setNow = (date: Date) => {
    clock = date;
  };
  return { requests, grants, users, service, setNow };
};

const submission = {
  name: "Grace Hopper",
  email: "grace@example.com",
  channels: ["chat" as const],
  honeypot: "",
};

const options = { expiresInDays: 7, minutesBudget: 30 };

const seedRequest = async (
  { requests }: ReturnType<typeof setup>,
  overrides: Partial<DemoAccessRequestData> = {},
) =>
  requests.create({
    name: "Grace Hopper",
    email: "grace@example.com",
    channels: ["phone", "chat"],
    status: "pending",
    createdAt: now,
    ...overrides,
  });

let context: ReturnType<typeof setup>;

beforeEach(() => {
  context = setup();
});

describe("requestAccess", () => {
  it("saves a pending request with the requester's account", async () => {
    await context.service.requestAccess({
      submission: { ...submission, company: "Navy", note: "Evenings" },
      account: { uid: "grace-uid", email: "Grace@Example.com" },
      clientKey: "1.2.3.4",
    });

    expect([...context.requests.stored.values()]).toEqual([
      {
        id: "request-1",
        name: "Grace Hopper",
        email: "grace@example.com",
        company: "Navy",
        note: "Evenings",
        channels: ["chat"],
        uid: "grace-uid",
        status: "pending",
        createdAt: now,
      },
    ]);
  });

  it("leaves the account off when the request names another email", async () => {
    await context.service.requestAccess({
      submission: { ...submission, email: "someone-else@example.com" },
      account: { uid: "grace-uid", email: "grace@example.com" },
      clientKey: "1.2.3.4",
    });

    expect(context.requests.stored.get("request-1")?.uid).toBeUndefined();
  });

  it("saves a guest's request without a uid", async () => {
    await context.service.requestAccess({ submission, clientKey: "1.2.3.4" });

    expect(context.requests.stored.get("request-1")?.uid).toBeUndefined();
  });

  it("drops what bots send without telling them", async () => {
    await context.service.requestAccess({
      submission: { ...submission, honeypot: "555-0100" },
      clientKey: "1.2.3.4",
    });

    expect(context.requests.create).not.toHaveBeenCalled();
  });

  it("stops a client that sends too many requests", async () => {
    const limited = setup({ rateLimiter: denyAll });

    await expect(
      limited.service.requestAccess({ submission, clientKey: "1.2.3.4" }),
    ).rejects.toThrow(DemoRequestRateLimitError);
    expect(limited.requests.create).not.toHaveBeenCalled();
  });
});

describe("requestAccessFromCall", () => {
  const input = {
    name: "Grace Hopper",
    email: "grace@example.com",
    channels: ["phone" as const],
  };

  it("saves a pending request tied to the call", async () => {
    const request = await context.service.requestAccessFromCall({
      input,
      callId: "call-1",
    });

    expect(request).toMatchObject({
      callId: "call-1",
      channels: ["phone"],
      status: "pending",
    });
  });

  it("keeps one request per call when the receptionist asks again", async () => {
    const first = await context.service.requestAccessFromCall({
      input,
      callId: "call-1",
    });
    const second = await context.service.requestAccessFromCall({
      input: { ...input, channels: ["chat"] },
      callId: "call-1",
    });

    expect(second).toEqual(first);
    expect(context.requests.stored.size).toBe(1);
  });
});

describe("listRequests", () => {
  it("pairs each request with its grants", async () => {
    const request = await seedRequest(context);
    const other = await seedRequest(context, { email: "ada@example.com" });
    await context.service.grantByLink({ requestId: request.id, options });

    const listed = await context.service.listRequests();

    expect(listed).toEqual([
      { request: other, grants: [] },
      {
        request: { ...request, status: "granted" },
        grants: [expect.objectContaining({ requestId: request.id })],
      },
    ]);
  });
});

describe("grantToAccount", () => {
  it("unlocks the demo on the account that uses the request's email", async () => {
    const request = await seedRequest(context);

    const { grant, request: granted } = await context.service.grantToAccount({
      requestId: request.id,
      options,
    });

    expect(granted).toEqual(request);
    expect(grant).toEqual({
      id: "grant-1",
      requestId: request.id,
      channels: ["phone", "chat"],
      mode: "account",
      uid: "grace-uid",
      phoneCode: "042137",
      expiresAt: new Date("2026-11-25T10:00:00.000Z"),
      minutesBudget: 30,
      minutesUsed: 0,
      createdAt: now,
    });
    expect(context.requests.stored.get(request.id)?.status).toBe("granted");
  });

  it("prefers the account the requester was signed in with", async () => {
    const request = await seedRequest(context, {
      email: "someone-else@example.com",
      uid: "signed-in-uid",
    });

    const { grant } = await context.service.grantToAccount({
      requestId: request.id,
      options,
    });

    expect(grant.uid).toBe("signed-in-uid");
    expect(context.users.findByEmail).not.toHaveBeenCalled();
  });

  it("gives no phone code when the phone demo isn't included", async () => {
    const request = await seedRequest(context, { channels: ["chat"] });

    const { grant } = await context.service.grantToAccount({
      requestId: request.id,
      options,
    });

    expect(grant.phoneCode).toBeUndefined();
  });

  it("draws a new code while the code is held by an active grant", async () => {
    context = setup({ phoneCodes: ["111111", "111111", "222222"] });
    const first = await seedRequest(context);
    const second = await seedRequest(context);

    await context.service.grantToAccount({ requestId: first.id, options });
    const { grant } = await context.service.grantToAccount({
      requestId: second.id,
      options,
    });

    expect(grant.phoneCode).toBe("222222");
  });

  it("reuses a code whose grant has expired or been revoked", async () => {
    context = setup({ phoneCodes: ["111111", "111111", "111111"] });
    const requests = [
      await seedRequest(context),
      await seedRequest(context),
      await seedRequest(context),
    ];

    const { grant: revoked } = await context.service.grantToAccount({
      requestId: requests[0]!.id,
      options,
    });
    await context.service.revoke(revoked.id);
    const { grant: expiring } = await context.service.grantToAccount({
      requestId: requests[1]!.id,
      options: { ...options, expiresInDays: 1 },
    });
    context.setNow(new Date(expiring.expiresAt.getTime() + 1));
    const { grant } = await context.service.grantToAccount({
      requestId: requests[2]!.id,
      options,
    });

    expect(grant.phoneCode).toBe("111111");
  });

  it("explains when no account uses the email", async () => {
    const request = await seedRequest(context, { email: "ada@example.com" });

    await expect(
      context.service.grantToAccount({ requestId: request.id, options }),
    ).rejects.toThrow(new DemoAccountNotFoundError("ada@example.com"));
    expect(context.grants.create).not.toHaveBeenCalled();
    expect(context.requests.stored.get(request.id)?.status).toBe("pending");
  });

  it("refuses an unknown request", async () => {
    await expect(
      context.service.grantToAccount({ requestId: "missing", options }),
    ).rejects.toThrow(DemoRequestNotFoundError);
  });
});

describe("grantByLink", () => {
  it("stores only the token's hash and returns the link once", async () => {
    const request = await seedRequest(context);

    const { url, grant } = await context.service.grantByLink({
      requestId: request.id,
      options: { expiresInDays: 3, minutesBudget: 15 },
    });

    expect(url).toBe(`https://studioartemis.io/demo/${token}`);
    expect(grant).toMatchObject({
      mode: "link",
      tokenHash: sha256(token),
      expiresAt: new Date("2026-11-21T10:00:00.000Z"),
      minutesBudget: 15,
    });
    expect(grant.uid).toBeUndefined();
    expect(JSON.stringify([...context.grants.stored.values()])).not.toContain(
      token,
    );
    expect(context.requests.stored.get(request.id)?.status).toBe("granted");
  });
});

describe("resolveGrantByPhoneCode", () => {
  const grantPhone = async () => {
    const request = await seedRequest(context, { channels: ["phone"] });
    return (
      await context.service.grantToAccount({ requestId: request.id, options })
    ).grant;
  };

  it("finds the active grant holding the code", async () => {
    const grant = await grantPhone();

    expect(await context.service.resolveGrantByPhoneCode("042137")).toEqual(
      grant,
    );
  });

  it("finds nothing for an unknown or malformed code", async () => {
    await grantPhone();

    expect(
      await context.service.resolveGrantByPhoneCode("000000"),
    ).toBeUndefined();
    expect(
      await context.service.resolveGrantByPhoneCode("4213"),
    ).toBeUndefined();
    expect(context.grants.listByPhoneCode).toHaveBeenCalledTimes(1);
  });

  it("finds nothing once the grant has expired or been revoked", async () => {
    const grant = await grantPhone();

    context.setNow(grant.expiresAt);
    expect(
      await context.service.resolveGrantByPhoneCode("042137"),
    ).toBeUndefined();

    context.setNow(now);
    await context.service.revoke(grant.id);
    expect(
      await context.service.resolveGrantByPhoneCode("042137"),
    ).toBeUndefined();
  });

  it("trusts no code that two active grants share", async () => {
    const grant = await grantPhone();
    // Only grants from before codes were made unique could share one.
    context.grants.stored.set("legacy", { ...grant, id: "legacy" });

    expect(
      await context.service.resolveGrantByPhoneCode("042137"),
    ).toBeUndefined();
  });
});

describe("resolveGrantByToken", () => {
  const grantLink = async () => {
    const request = await seedRequest(context);
    return context.service.grantByLink({ requestId: request.id, options });
  };

  it("finds the grant a link token opens", async () => {
    const { grant } = await grantLink();

    expect(await context.service.resolveGrantByToken(token)).toEqual(grant);
  });

  it("finds nothing for an unknown or malformed token", async () => {
    await grantLink();

    expect(
      await context.service.resolveGrantByToken("U".repeat(43)),
    ).toBeUndefined();
    expect(await context.service.resolveGrantByToken("x/y")).toBeUndefined();
    expect(context.grants.findByTokenHash).toHaveBeenCalledTimes(1);
  });

  it("finds nothing once the grant expires", async () => {
    await grantLink();
    context.setNow(new Date("2026-11-25T10:00:00.000Z"));

    expect(await context.service.resolveGrantByToken(token)).toBeUndefined();
  });

  it("finds nothing once the grant is revoked", async () => {
    const { grant } = await grantLink();
    await context.service.revoke(grant.id);

    expect(await context.service.resolveGrantByToken(token)).toBeUndefined();
  });
});

describe("resolveGrantForUser", () => {
  it("finds the newest active grant on the account", async () => {
    const request = await seedRequest(context);
    await context.service.grantToAccount({ requestId: request.id, options });
    context.setNow(new Date("2026-11-19T10:00:00.000Z"));
    const { grant: newer } = await context.service.grantToAccount({
      requestId: request.id,
      options,
    });

    expect(await context.service.resolveGrantForUser("grace-uid")).toEqual(
      newer,
    );
  });

  it("skips revoked and expired grants", async () => {
    const request = await seedRequest(context);
    const { grant: older } = await context.service.grantToAccount({
      requestId: request.id,
      options: { expiresInDays: 30, minutesBudget: 30 },
    });
    const { grant: newer } = await context.service.grantToAccount({
      requestId: request.id,
      options: { expiresInDays: 1, minutesBudget: 30 },
    });
    await context.service.revoke(older.id);

    expect(await context.service.resolveGrantForUser("grace-uid")).toEqual(
      newer,
    );
    context.setNow(new Date("2026-11-20T10:00:00.000Z"));
    expect(
      await context.service.resolveGrantForUser("grace-uid"),
    ).toBeUndefined();
  });

  it("finds nothing for a user without grants", async () => {
    expect(await context.service.resolveGrantForUser("nobody")).toBeUndefined();
  });
});

describe("listActiveGrantsForUser", () => {
  it("lists every active grant on the account, newest first", async () => {
    const request = await seedRequest(context);
    const { grant: older } = await context.service.grantToAccount({
      requestId: request.id,
      options,
    });
    context.setNow(new Date("2026-11-19T10:00:00.000Z"));
    const { grant: newer } = await context.service.grantToAccount({
      requestId: request.id,
      options,
    });
    const { grant: revoked } = await context.service.grantToAccount({
      requestId: request.id,
      options,
    });
    await context.service.revoke(revoked.id);

    expect(await context.service.listActiveGrantsForUser("grace-uid")).toEqual([
      newer,
      older,
    ]);
  });
});

describe("decline", () => {
  it("declines a pending request", async () => {
    const request = await seedRequest(context);

    await context.service.decline(request.id);

    expect(context.requests.stored.get(request.id)?.status).toBe("declined");
  });

  it("leaves a request that was already answered alone", async () => {
    const request = await seedRequest(context, { status: "granted" });

    await expect(context.service.decline(request.id)).rejects.toThrow(
      DemoRequestNotPendingError,
    );
    expect(context.requests.updateStatus).not.toHaveBeenCalled();
  });

  it("refuses an unknown request", async () => {
    await expect(context.service.decline("missing")).rejects.toThrow(
      DemoRequestNotFoundError,
    );
  });
});

describe("revoke", () => {
  it("stamps the time it was revoked, once", async () => {
    const request = await seedRequest(context);
    const { grant } = await context.service.grantToAccount({
      requestId: request.id,
      options,
    });

    await context.service.revoke(grant.id);
    context.setNow(new Date("2026-11-19T10:00:00.000Z"));
    await context.service.revoke(grant.id);

    expect(context.grants.stored.get(grant.id)?.revokedAt).toEqual(now);
    expect(context.grants.revoke).toHaveBeenCalledTimes(1);
  });

  it("refuses an unknown grant", async () => {
    await expect(context.service.revoke("missing")).rejects.toThrow(
      DemoGrantNotFoundError,
    );
  });
});
