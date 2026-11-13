// @vitest-environment node
import { exportPKCS8, generateKeyPair } from "jose";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const serverEnvKeys = [
  "FIREBASE_PROJECT_ID",
  "FIREBASE_CLIENT_EMAIL",
  "FIREBASE_PRIVATE_KEY",
  "FIRESTORE_EMULATOR_HOST",
  "FIREBASE_AUTH_EMULATOR_HOST",
];

const fetchMock = vi.fn<typeof globalThis.fetch>();

const jsonReply = (body: unknown) =>
  new Response(JSON.stringify(body), {
    headers: { "content-type": "application/json" },
  });

const requestOf = (call: number) => {
  const [input, init] = fetchMock.mock.calls[call] ?? [];
  return {
    url: String(input),
    authorization: new Headers(init?.headers).get("authorization"),
  };
};

const loadAdmin = () => import("@/lib/firebase/admin");

beforeEach(() => {
  vi.resetModules();
  fetchMock.mockReset();
  fetchMock.mockImplementation(async () => jsonReply({}));
  vi.stubGlobal("fetch", fetchMock);
  serverEnvKeys.forEach((key) => vi.stubEnv(key, ""));
});

afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});

describe("getAdminFirestore", () => {
  it("talks to the Firestore emulator as its owner", async () => {
    vi.stubEnv("FIRESTORE_EMULATOR_HOST", "127.0.0.1:8380");
    const { getAdminFirestore } = await loadAdmin();

    await getAdminFirestore().get("users", "uid-1");

    expect(requestOf(0)).toEqual({
      url: "http://127.0.0.1:8380/v1/projects/demo-studio-artemis/databases/(default)/documents/users/uid-1",
      authorization: "Bearer owner",
    });
  });

  it("uses an access token for the service account in production", async () => {
    const { privateKey } = await generateKeyPair("RS256", {
      extractable: true,
    });
    vi.stubEnv("FIREBASE_PROJECT_ID", "studio-artemis-app");
    vi.stubEnv("FIREBASE_CLIENT_EMAIL", "sa@studio-artemis-app.com");
    vi.stubEnv(
      "FIREBASE_PRIVATE_KEY",
      JSON.stringify(await exportPKCS8(privateKey)),
    );
    fetchMock.mockResolvedValueOnce(
      jsonReply({ access_token: "ya29.token", expires_in: 3600 }),
    );
    const { getAdminFirestore } = await loadAdmin();

    await getAdminFirestore().get("users", "uid-1");

    expect(requestOf(0).url).toBe("https://oauth2.googleapis.com/token");
    expect(requestOf(1)).toEqual({
      url: "https://firestore.googleapis.com/v1/projects/studio-artemis-app/databases/(default)/documents/users/uid-1",
      authorization: "Bearer ya29.token",
    });
  });

  it("explains how to configure a missing service account", async () => {
    vi.stubEnv("FIREBASE_PROJECT_ID", "studio-artemis-app");
    const { getAdminFirestore } = await loadAdmin();

    expect(() => getAdminFirestore()).toThrow(/FIREBASE_PRIVATE_KEY/);
  });
});

describe("getAdminAuth", () => {
  it("talks to the Auth emulator as its owner", async () => {
    vi.stubEnv("FIREBASE_AUTH_EMULATOR_HOST", "127.0.0.1:9399");
    const { getAdminAuth } = await loadAdmin();

    await getAdminAuth().setCustomUserClaims("uid-1", { admin: true });

    expect(requestOf(0)).toEqual({
      url: "http://127.0.0.1:9399/identitytoolkit.googleapis.com/v1/projects/demo-studio-artemis/accounts:update",
      authorization: "Bearer owner",
    });
  });

  it("explains how to configure a missing service account", async () => {
    vi.stubEnv("FIREBASE_PROJECT_ID", "studio-artemis-app");
    const { getAdminAuth } = await loadAdmin();

    expect(() => getAdminAuth()).toThrow(/FIREBASE_CLIENT_EMAIL/);
  });
});
