// @vitest-environment node
import {
  exportPKCS8,
  generateKeyPair,
  importSPKI,
  jwtVerify,
  exportSPKI,
} from "jose";
import { describe, expect, it, vi } from "vitest";
import { createAccessTokenProvider } from "@/lib/firebase/google-access-token";

const tokenEndpoint = "https://oauth2.googleapis.com/token";

const serviceAccount = async () => {
  const { privateKey, publicKey } = await generateKeyPair("RS256", {
    extractable: true,
  });
  return {
    clientEmail: "sa@studio-artemis-app.iam.gserviceaccount.com",
    privateKey: await exportPKCS8(privateKey),
    publicKeyPem: await exportSPKI(publicKey),
  };
};

const tokenReply = (accessToken: string, expiresIn = 3600) =>
  new Response(
    JSON.stringify({ access_token: accessToken, expires_in: expiresIn }),
    { headers: { "content-type": "application/json" } },
  );

describe("createAccessTokenProvider", () => {
  it("exchanges a signed service account assertion for an access token", async () => {
    const account = await serviceAccount();
    const fetch = vi.fn(
      async (input: RequestInfo | URL, init?: RequestInit) => {
        void input;
        void init;
        return tokenReply("ya29.token");
      },
    );
    const provider = createAccessTokenProvider({ ...account, fetch });

    await expect(provider()).resolves.toBe("ya29.token");

    const [input, init] = fetch.mock.calls[0] ?? [];
    expect(String(input)).toBe(tokenEndpoint);
    const form = new URLSearchParams(String(init?.body));
    expect(form.get("grant_type")).toBe(
      "urn:ietf:params:oauth:grant-type:jwt-bearer",
    );
    const { payload } = await jwtVerify(
      form.get("assertion") ?? "",
      await importSPKI(account.publicKeyPem, "RS256"),
      { issuer: account.clientEmail, audience: tokenEndpoint },
    );
    expect(payload.scope).toContain(
      "https://www.googleapis.com/auth/datastore",
    );
    expect(payload.scope).toContain(
      "https://www.googleapis.com/auth/identitytoolkit",
    );
  });

  it("reuses the token until shortly before it expires", async () => {
    const account = await serviceAccount();
    let now = 1_700_000_000_000;
    const fetch = vi
      .fn<typeof globalThis.fetch>()
      .mockResolvedValueOnce(tokenReply("first", 3600))
      .mockResolvedValueOnce(tokenReply("second", 3600));
    const provider = createAccessTokenProvider({
      ...account,
      fetch,
      now: () => now,
    });

    await expect(provider()).resolves.toBe("first");
    now += 50 * 60 * 1000;
    await expect(provider()).resolves.toBe("first");
    now += 6 * 60 * 1000;
    await expect(provider()).resolves.toBe("second");
    expect(fetch).toHaveBeenCalledTimes(2);
  });

  it("explains a rejected exchange", async () => {
    const account = await serviceAccount();
    const fetch = vi.fn<typeof globalThis.fetch>(
      async () =>
        new Response(JSON.stringify({ error: "invalid_grant" }), {
          status: 400,
        }),
    );

    await expect(
      createAccessTokenProvider({ ...account, fetch })(),
    ).rejects.toThrow(/invalid_grant/);
  });
});
