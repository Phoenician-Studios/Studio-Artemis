// @vitest-environment node
import {
  createLocalJWKSet,
  exportJWK,
  generateKeyPair,
  SignJWT,
  type JWTPayload,
} from "jose";
import { beforeAll, describe, expect, it, vi } from "vitest";
import {
  createRestAdminAuth,
  FirebaseAuthError,
} from "@/lib/firebase/auth-rest";

const projectId = "studio-artemis-app";
const nowSeconds = 1_800_000_000;
const now = () => nowSeconds * 1000;
const idTokenIssuer = `https://securetoken.google.com/${projectId}`;
const sessionIssuer = `https://session.firebase.google.com/${projectId}`;

let signingKey: CryptoKey;
let keys: ReturnType<typeof createLocalJWKSet>;

beforeAll(async () => {
  const pair = await generateKeyPair("RS256", { extractable: true });
  signingKey = pair.privateKey;
  keys = createLocalJWKSet({
    keys: [
      { ...(await exportJWK(pair.publicKey)), kid: "key-1", alg: "RS256" },
    ],
  });
});

const sign = (claims: JWTPayload & Record<string, unknown>, kid = "key-1") =>
  new SignJWT({
    aud: projectId,
    sub: "uid-1",
    iat: nowSeconds - 60,
    exp: nowSeconds + 3600,
    auth_time: nowSeconds - 60,
    email: "ada@example.com",
    ...claims,
  })
    .setProtectedHeader({ alg: "RS256", kid })
    .sign(signingKey);

type Reply = { status?: number; body?: unknown };

const fakeFetch = (...replies: Reply[]) => {
  const queue = [...replies];
  return vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
    void input;
    void init;
    const { status = 200, body = {} } = queue.shift() ?? {};
    return new Response(JSON.stringify(body), { status });
  });
};

const createAuth = (fetch = fakeFetch()) =>
  createRestAdminAuth({
    projectId,
    origin: "https://identitytoolkit.googleapis.com",
    authorize: async () => "Bearer access-token",
    fetch,
    tokenVerification: { kind: "signed", idTokenKeys: keys, sessionKeys: keys },
    now,
  });

const requestOf = (fetch: ReturnType<typeof fakeFetch>, call = 0) => {
  const [input, init] = fetch.mock.calls[call] ?? [];
  return {
    url: String(input),
    body: init?.body ? JSON.parse(String(init.body)) : undefined,
  };
};

const expectAuthCode = async (promise: Promise<unknown>, code: string) => {
  await expect(promise).rejects.toBeInstanceOf(FirebaseAuthError);
  await expect(promise).rejects.toMatchObject({ code });
};

describe("verifyIdToken", () => {
  it("returns the claims of a valid token", async () => {
    const token = await sign({ iss: idTokenIssuer, name: "Ada", admin: true });

    await expect(createAuth().verifyIdToken(token)).resolves.toMatchObject({
      uid: "uid-1",
      email: "ada@example.com",
      name: "Ada",
      admin: true,
      auth_time: nowSeconds - 60,
    });
  });

  it("rejects an expired token", async () => {
    const token = await sign({ iss: idTokenIssuer, exp: nowSeconds - 1 });

    await expectAuthCode(
      createAuth().verifyIdToken(token),
      "auth/id-token-expired",
    );
  });

  it.each([
    ["another project", { iss: idTokenIssuer, aud: "other-project" }],
    ["a session cookie issuer", { iss: sessionIssuer }],
    ["an empty subject", { iss: idTokenIssuer, sub: "" }],
    ["a future auth time", { iss: idTokenIssuer, auth_time: nowSeconds + 60 }],
  ])("rejects a token for %s", async (_label, claims) => {
    const token = await sign(claims);

    await expectAuthCode(
      createAuth().verifyIdToken(token),
      "auth/argument-error",
    );
  });

  it("rejects a token signed with an unknown key", async () => {
    const token = await sign({ iss: idTokenIssuer }, "unknown-key");

    await expectAuthCode(
      createAuth().verifyIdToken(token),
      "auth/argument-error",
    );
  });

  it("rejects garbage", async () => {
    await expectAuthCode(
      createAuth().verifyIdToken("not-a-jwt"),
      "auth/argument-error",
    );
  });
});

describe("verifySessionCookie", () => {
  const user = (overrides: Record<string, unknown> = {}) => ({
    body: { users: [{ localId: "uid-1", ...overrides }] },
  });

  it("returns the claims of a valid, unrevoked cookie", async () => {
    const fetch = fakeFetch(user({ validSince: String(nowSeconds - 3600) }));
    const cookie = await sign({ iss: sessionIssuer });

    await expect(
      createAuth(fetch).verifySessionCookie(cookie, true),
    ).resolves.toMatchObject({ uid: "uid-1" });
    expect(requestOf(fetch)).toEqual({
      url: `https://identitytoolkit.googleapis.com/v1/projects/${projectId}/accounts:lookup`,
      body: { localId: ["uid-1"] },
    });
  });

  it("rejects a cookie issued before the user's sessions were revoked", async () => {
    const fetch = fakeFetch(user({ validSince: String(nowSeconds) }));
    const cookie = await sign({ iss: sessionIssuer });

    await expectAuthCode(
      createAuth(fetch).verifySessionCookie(cookie, true),
      "auth/session-cookie-revoked",
    );
  });

  it("rejects the cookie of a disabled user", async () => {
    const fetch = fakeFetch(user({ disabled: true }));
    const cookie = await sign({ iss: sessionIssuer });

    await expectAuthCode(
      createAuth(fetch).verifySessionCookie(cookie, true),
      "auth/user-disabled",
    );
  });

  it("rejects the cookie of a deleted user", async () => {
    const fetch = fakeFetch({ body: {} });
    const cookie = await sign({ iss: sessionIssuer });

    await expectAuthCode(
      createAuth(fetch).verifySessionCookie(cookie, true),
      "auth/user-not-found",
    );
  });

  it("skips the user lookup when revocation isn't checked", async () => {
    const fetch = fakeFetch();
    const cookie = await sign({ iss: sessionIssuer });

    await createAuth(fetch).verifySessionCookie(cookie, false);

    expect(fetch).not.toHaveBeenCalled();
  });

  it("rejects an ID token passed as a session cookie", async () => {
    const token = await sign({ iss: idTokenIssuer });

    await expectAuthCode(
      createAuth().verifySessionCookie(token, true),
      "auth/argument-error",
    );
  });

  it("rejects an expired cookie", async () => {
    const cookie = await sign({ iss: sessionIssuer, exp: nowSeconds - 1 });

    await expectAuthCode(
      createAuth().verifySessionCookie(cookie, true),
      "auth/session-cookie-expired",
    );
  });

  it("surfaces a failed user lookup as an outage, not a sign-out", async () => {
    const fetch = fakeFetch({
      status: 503,
      body: { error: { message: "UNAVAILABLE" } },
    });
    const cookie = await sign({ iss: sessionIssuer });

    const verification = createAuth(fetch).verifySessionCookie(cookie, true);

    await expect(verification).rejects.toMatchObject({
      code: "auth/internal-error",
    });
  });
});

describe("Identity Toolkit calls", () => {
  it("creates a session cookie lasting the given duration", async () => {
    const fetch = fakeFetch({ body: { sessionCookie: "cookie-value" } });

    await expect(
      createAuth(fetch).createSessionCookie("id-token", {
        expiresIn: 5 * 24 * 60 * 60 * 1000,
      }),
    ).resolves.toBe("cookie-value");
    expect(requestOf(fetch)).toEqual({
      url: `https://identitytoolkit.googleapis.com/v1/projects/${projectId}:createSessionCookie`,
      body: { idToken: "id-token", validDuration: "432000" },
    });
  });

  it("maps Identity Toolkit errors to auth error codes", async () => {
    const fetch = fakeFetch({
      status: 400,
      body: { error: { message: "INVALID_ID_TOKEN" } },
    });

    await expectAuthCode(
      createAuth(fetch).createSessionCookie("id-token", { expiresIn: 60_000 }),
      "auth/invalid-id-token",
    );
  });

  it("revokes refresh tokens from now on", async () => {
    const fetch = fakeFetch({});

    await createAuth(fetch).revokeRefreshTokens("uid-1");

    expect(requestOf(fetch).body).toEqual({
      localId: "uid-1",
      validSince: String(nowSeconds),
    });
  });

  it("looks a user up by email with their custom claims", async () => {
    const fetch = fakeFetch({
      body: {
        users: [{ localId: "uid-1", customAttributes: '{"beta":true}' }],
      },
    });

    await expect(
      createAuth(fetch).getUserByEmail("ada@example.com"),
    ).resolves.toEqual({ uid: "uid-1", customClaims: { beta: true } });
    expect(requestOf(fetch).body).toEqual({ email: ["ada@example.com"] });
  });

  it("reports an unknown email as user-not-found", async () => {
    await expectAuthCode(
      createAuth(fakeFetch({ body: {} })).getUserByEmail("x@example.com"),
      "auth/user-not-found",
    );
  });

  it("stores custom claims as JSON", async () => {
    const fetch = fakeFetch({});

    await createAuth(fetch).setCustomUserClaims("uid-1", { admin: true });

    expect(requestOf(fetch)).toEqual({
      url: `https://identitytoolkit.googleapis.com/v1/projects/${projectId}/accounts:update`,
      body: { localId: "uid-1", customAttributes: '{"admin":true}' },
    });
  });
});

describe("emulator tokens", () => {
  // The Auth emulator signs nothing: tokens carry `alg: none`.
  const unsigned = (claims: Record<string, unknown>) => {
    const encode = (part: unknown) =>
      Buffer.from(JSON.stringify(part)).toString("base64url");
    return `${encode({ alg: "none", typ: "JWT" })}.${encode({
      aud: "demo-studio-artemis",
      sub: "uid-1",
      iat: nowSeconds - 60,
      exp: nowSeconds + 3600,
      auth_time: nowSeconds - 60,
      ...claims,
    })}.`;
  };

  const emulatorAuth = () =>
    createRestAdminAuth({
      projectId: "demo-studio-artemis",
      origin: "http://127.0.0.1:9399/identitytoolkit.googleapis.com",
      authorize: async () => "Bearer owner",
      fetch: fakeFetch(),
      tokenVerification: { kind: "emulator" },
      now,
    });

  it("accepts unsigned tokens but still checks their claims", async () => {
    const auth = emulatorAuth();

    await expect(
      auth.verifyIdToken(
        unsigned({ iss: "https://securetoken.google.com/demo-studio-artemis" }),
      ),
    ).resolves.toMatchObject({ uid: "uid-1" });
    await expectAuthCode(
      auth.verifyIdToken(unsigned({ iss: "https://evil.example.com" })),
      "auth/argument-error",
    );
  });

  it("refuses emulator mode for a real project", () => {
    expect(() =>
      createRestAdminAuth({
        projectId,
        origin: "http://127.0.0.1:9399/identitytoolkit.googleapis.com",
        authorize: async () => "Bearer owner",
        tokenVerification: { kind: "emulator" },
      }),
    ).toThrow(/demo-/);
  });
});
