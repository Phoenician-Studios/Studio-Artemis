import "server-only";
import { createHash, randomBytes, randomInt } from "node:crypto";
import type { z } from "zod";
import { clientEnv } from "@/lib/env";
import { getAdminFirestore } from "@/lib/firebase/admin";
import {
  createDemoAccessRequestsRepository,
  type DemoAccessRequestsRepository,
} from "@/lib/repositories/demo-access-requests-repository";
import {
  createDemoGrantsRepository,
  type DemoGrantsRepository,
} from "@/lib/repositories/demo-grants-repository";
import { createRateLimitsRepository } from "@/lib/repositories/rate-limits-repository";
import {
  createUsersRepository,
  type UsersRepository,
} from "@/lib/repositories/users-repository";
import { demoHref } from "@/lib/routes";
import {
  DemoAccountNotFoundError,
  DemoGrantNotFoundError,
  DemoRequestNotFoundError,
  DemoRequestNotPendingError,
  DemoRequestRateLimitError,
} from "@/lib/services/demo-access-errors";
import {
  createRateLimiter,
  type RateLimiter,
} from "@/lib/services/rate-limiter";
import type {
  DemoAccessRequest,
  DemoAccessRequestData,
  DemoGrant,
  DemoGrantData,
} from "@/lib/types/models";
import {
  demoTokenSchema,
  phoneCodeSchema,
  type demoAccessRequestSubmissionSchema,
  type DemoGrantOptions,
  type requestFullDemoInputSchema,
} from "@/lib/validation/demo-access";

type DemoAccessServiceDependencies = {
  requests: Pick<
    DemoAccessRequestsRepository,
    "create" | "createForCall" | "findById" | "listRecent" | "updateStatus"
  >;
  grants: Pick<
    DemoGrantsRepository,
    | "create"
    | "findById"
    | "findByTokenHash"
    | "listByUid"
    | "listByRequestIds"
    | "revoke"
    | "createWithPhoneCode"
    | "listByPhoneCode"
  >;
  users: Pick<UsersRepository, "findByEmail">;
  rateLimiter: RateLimiter;
  now: () => Date;
  generateToken: () => string;
  generatePhoneCode: () => string;
  siteUrl: string;
};

type RequestAccess = {
  submission: z.output<typeof demoAccessRequestSubmissionSchema>;
  // The signed-in requester, if any.
  account?: { uid: string; email: string };
  // Identifies the sender for rate limiting, usually the client IP.
  clientKey: string;
};

type RequestAccessFromCall = {
  input: z.output<typeof requestFullDemoInputSchema>;
  callId: string;
};

type Grant = { requestId: string; options: DemoGrantOptions };

export type DemoAccessRequestWithGrants = {
  request: DemoAccessRequest;
  grants: DemoGrant[];
};

const dayMs = 24 * 60 * 60 * 1000;

// Only the hash is stored, so a database read never yields a working link.
export const hashDemoToken = (token: string) =>
  createHash("sha256").update(token).digest("hex");

export const isGrantActive = (grant: DemoGrant, at: Date) =>
  !grant.revokedAt && grant.expiresAt.getTime() > at.getTime();

export const createDemoAccessService = ({
  requests,
  grants,
  users,
  rateLimiter,
  now,
  generateToken,
  generatePhoneCode,
  siteUrl,
}: DemoAccessServiceDependencies) => {
  const findRequest = async (requestId: string) => {
    const request = await requests.findById(requestId);
    if (!request) throw new DemoRequestNotFoundError(requestId);
    return request;
  };

  const createPendingRequest = (
    fields: Omit<DemoAccessRequestData, "status" | "createdAt">,
  ) => requests.create({ ...fields, status: "pending", createdAt: now() });

  // The account is kept only when it uses the email on the request, so the
  // admin unlocks the demo for the person the request names, not whoever was
  // signed in when it was sent.
  const accountUidFor = (
    email: string,
    account: RequestAccess["account"],
  ): string | undefined =>
    account && account.email.toLowerCase() === email ? account.uid : undefined;

  const requestAccess = async ({
    submission,
    account,
    clientKey,
  }: RequestAccess) => {
    if (!(await rateLimiter.tryConsume(clientKey))) {
      throw new DemoRequestRateLimitError();
    }
    const { honeypot, ...input } = submission;
    // Bots get the same success response as people, so they learn nothing.
    if (honeypot !== "") return;

    await createPendingRequest({
      ...input,
      uid: accountUidFor(input.email, account),
    });
  };

  // The receptionist may ask more than once on a call; the first request
  // stands, so a chatty call can't flood the admin.
  const requestAccessFromCall = async ({
    input,
    callId,
  }: RequestAccessFromCall): Promise<DemoAccessRequest> =>
    requests.createForCall(callId, {
      ...input,
      callId,
      status: "pending",
      createdAt: now(),
    });

  const listRequests = async (): Promise<DemoAccessRequestWithGrants[]> => {
    const recent = await requests.listRecent();
    const requestGrants = await grants.listByRequestIds(
      recent.map(({ id }) => id),
    );
    return recent.map((request) => ({
      request,
      grants: requestGrants.filter(({ requestId }) => requestId === request.id),
    }));
  };

  const grantFields = (
    request: DemoAccessRequest,
    { expiresInDays, minutesBudget }: DemoGrantOptions,
  ) => {
    const createdAt = now();
    return {
      requestId: request.id,
      channels: request.channels,
      expiresAt: new Date(createdAt.getTime() + expiresInDays * dayMs),
      minutesBudget,
      minutesUsed: 0,
      createdAt,
    } satisfies Omit<DemoGrantData, "mode" | "phoneCode">;
  };

  // A phone grant gets a code no active grant holds, so a code always leads
  // to one demo. Codes of expired or revoked grants are handed out again.
  const createGrant = (data: Omit<DemoGrantData, "phoneCode">) => {
    if (!data.channels.includes("phone")) return grants.create(data);
    const at = now();
    return grants.createWithPhoneCode(data, {
      generatePhoneCode,
      isCodeFree: (holder) => !holder || !isGrantActive(holder, at),
    });
  };

  const saveGrant = async (data: Omit<DemoGrantData, "phoneCode">) => {
    const grant = await createGrant(data);
    await requests.updateStatus(data.requestId, "granted");
    return grant;
  };

  const findAccountUid = async (request: DemoAccessRequest) => {
    if (request.uid) return request.uid;
    const user = await users.findByEmail(request.email);
    if (!user) throw new DemoAccountNotFoundError(request.email);
    return user.id;
  };

  const grantToAccount = async ({ requestId, options }: Grant) => {
    const request = await findRequest(requestId);
    const uid = await findAccountUid(request);
    const grant = await saveGrant({
      ...grantFields(request, options),
      mode: "account",
      uid,
    });
    return { grant, request };
  };

  const grantByLink = async ({ requestId, options }: Grant) => {
    const request = await findRequest(requestId);
    const token = generateToken();
    const grant = await saveGrant({
      ...grantFields(request, options),
      mode: "link",
      tokenHash: hashDemoToken(token),
    });
    return {
      grant,
      request,
      url: new URL(demoHref(token), siteUrl).toString(),
    };
  };

  // Newest first.
  const listActiveGrantsForUser = async (uid: string): Promise<DemoGrant[]> => {
    const at = now();
    return (await grants.listByUid(uid)).filter((grant) =>
      isGrantActive(grant, at),
    );
  };

  const resolveGrantForUser = async (
    uid: string,
  ): Promise<DemoGrant | undefined> => (await listActiveGrantsForUser(uid))[0];

  const resolveGrantByToken = async (
    token: string,
  ): Promise<DemoGrant | undefined> => {
    if (!demoTokenSchema.safeParse(token).success) return undefined;
    const grant = await grants.findByTokenHash(hashDemoToken(token));
    return grant && isGrantActive(grant, now()) ? grant : undefined;
  };

  // Codes are unique among active grants; two active grants share one only if
  // they predate that rule, and then neither is trusted.
  const resolveGrantByPhoneCode = async (
    code: string,
  ): Promise<DemoGrant | undefined> => {
    if (!phoneCodeSchema.safeParse(code).success) return undefined;
    const at = now();
    const active = (await grants.listByPhoneCode(code)).filter((grant) =>
      isGrantActive(grant, at),
    );
    return active.length === 1 ? active[0] : undefined;
  };

  const decline = async (requestId: string) => {
    const request = await findRequest(requestId);
    if (request.status !== "pending") {
      throw new DemoRequestNotPendingError(requestId);
    }
    await requests.updateStatus(requestId, "declined");
  };

  const revoke = async (grantId: string) => {
    const grant = await grants.findById(grantId);
    if (!grant) throw new DemoGrantNotFoundError(grantId);
    if (grant.revokedAt) return;
    await grants.revoke(grantId, now());
  };

  return {
    requestAccess,
    requestAccessFromCall,
    listRequests,
    grantToAccount,
    grantByLink,
    listActiveGrantsForUser,
    resolveGrantForUser,
    resolveGrantByToken,
    resolveGrantByPhoneCode,
    decline,
    revoke,
  };
};

export type DemoAccessService = ReturnType<typeof createDemoAccessService>;

const requestsPerClient = { limit: 5, windowMs: 10 * 60 * 1000 };

const generateToken = () => randomBytes(32).toString("base64url");

const generatePhoneCode = () =>
  randomInt(0, 1_000_000).toString().padStart(6, "0");

let demoAccessService: DemoAccessService | undefined;

export const getDemoAccessService = (): DemoAccessService => {
  if (demoAccessService) return demoAccessService;
  const db = getAdminFirestore();
  demoAccessService = createDemoAccessService({
    requests: createDemoAccessRequestsRepository(db),
    grants: createDemoGrantsRepository(db),
    users: createUsersRepository(db),
    rateLimiter: createRateLimiter({
      rateLimits: createRateLimitsRepository(db),
      name: "demo-request",
      ...requestsPerClient,
    }),
    now: () => new Date(),
    generateToken,
    generatePhoneCode,
    siteUrl: clientEnv.NEXT_PUBLIC_SITE_URL,
  });
  return demoAccessService;
};
