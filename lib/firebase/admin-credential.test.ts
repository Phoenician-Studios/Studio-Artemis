// @vitest-environment node
import { generateKeyPairSync } from "node:crypto";
import { importPKCS8 } from "jose";
import { describe, expect, it } from "vitest";
import {
  normalizePrivateKey,
  resolveAdminCredential,
} from "@/lib/firebase/admin-credential";

const pemBody = "-----BEGIN PRIVATE KEY-----\nabc\n-----END PRIVATE KEY-----";

describe("normalizePrivateKey", () => {
  it("turns escaped \\n sequences into real newlines", () => {
    const escaped =
      "-----BEGIN PRIVATE KEY-----\\nabc\\n-----END PRIVATE KEY-----";

    expect(normalizePrivateKey(escaped)).toBe(pemBody);
  });

  it("keeps a key that already has real newlines", () => {
    expect(normalizePrivateKey(pemBody)).toBe(pemBody);
  });

  it("strips one pair of wrapping double quotes", () => {
    expect(normalizePrivateKey(`"${pemBody}"`)).toBe(pemBody);
  });

  it("strips one pair of wrapping single quotes", () => {
    expect(normalizePrivateKey(`'${pemBody}'`)).toBe(pemBody);
  });

  it("leaves unbalanced quotes alone", () => {
    expect(normalizePrivateKey(`"${pemBody}`)).toBe(`"${pemBody}`);
  });
});

describe("resolveAdminCredential", () => {
  it("uses the service account when both credentials are set", () => {
    expect(
      resolveAdminCredential({
        FIREBASE_PROJECT_ID: "studio-artemis-app",
        FIREBASE_CLIENT_EMAIL: "sa@example.com",
        FIREBASE_PRIVATE_KEY: '"line\\nline"',
      }),
    ).toEqual({
      kind: "serviceAccount",
      projectId: "studio-artemis-app",
      clientEmail: "sa@example.com",
      privateKey: "line\nline",
    });
  });

  it("resolves a private key WebCrypto can import", async () => {
    const { privateKey } = generateKeyPairSync("rsa", { modulusLength: 2048 });
    const pem = privateKey.export({ type: "pkcs8", format: "pem" }).toString();
    const credential = resolveAdminCredential({
      FIREBASE_PROJECT_ID: "studio-artemis-app",
      FIREBASE_CLIENT_EMAIL: "sa@studio-artemis-app.iam.gserviceaccount.com",
      FIREBASE_PRIVATE_KEY: JSON.stringify(pem).slice(1, -1),
    });
    if (credential.kind !== "serviceAccount") {
      throw new Error("Expected a service account credential.");
    }

    await expect(
      importPKCS8(credential.privateKey, "RS256"),
    ).resolves.toBeDefined();
  });

  it("uses no credential when an emulator is configured", () => {
    expect(
      resolveAdminCredential({ FIRESTORE_EMULATOR_HOST: "127.0.0.1:8380" }),
    ).toEqual({ kind: "emulator" });
    expect(
      resolveAdminCredential({ FIREBASE_AUTH_EMULATOR_HOST: "127.0.0.1:9399" }),
    ).toEqual({ kind: "emulator" });
  });

  it("reports a missing credential otherwise", () => {
    expect(resolveAdminCredential({})).toEqual({ kind: "missing" });
  });

  it("reports a missing credential when only one field is set", () => {
    expect(
      resolveAdminCredential({ FIREBASE_CLIENT_EMAIL: "sa@example.com" }),
    ).toEqual({ kind: "missing" });
  });
});
