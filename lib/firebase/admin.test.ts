// @vitest-environment node
import type { App } from "firebase-admin/app";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("firebase-admin/app", () => ({
  getApps: vi.fn(() => []),
  initializeApp: vi.fn((options: unknown) => ({ options })),
  cert: vi.fn((serviceAccount: unknown) => ({ serviceAccount })),
  applicationDefault: vi.fn(() => ({ applicationDefault: true })),
}));

vi.mock("firebase-admin/firestore", () => ({
  getFirestore: vi.fn((app: unknown) => ({ app })),
}));

vi.mock("firebase-admin/auth", () => ({
  getAuth: vi.fn((app: unknown) => ({ app })),
}));

const serverEnvKeys = [
  "FIREBASE_PROJECT_ID",
  "FIREBASE_CLIENT_EMAIL",
  "FIREBASE_PRIVATE_KEY",
  "FIRESTORE_EMULATOR_HOST",
  "FIREBASE_AUTH_EMULATOR_HOST",
];

beforeEach(() => {
  vi.clearAllMocks();
  serverEnvKeys.forEach((key) => vi.stubEnv(key, ""));
});

afterEach(() => {
  vi.unstubAllEnvs();
});

describe("getAdminFirestore", () => {
  it("uses the service account with a normalized private key", async () => {
    vi.stubEnv("FIREBASE_PROJECT_ID", "studio-artemis-app");
    vi.stubEnv("FIREBASE_CLIENT_EMAIL", "sa@studio-artemis-app.com");
    vi.stubEnv("FIREBASE_PRIVATE_KEY", '"line1\\nline2"');
    const { getAdminFirestore } = await import("@/lib/firebase/admin");
    const { cert, initializeApp } = await import("firebase-admin/app");

    getAdminFirestore();

    expect(cert).toHaveBeenCalledWith({
      projectId: "studio-artemis-app",
      clientEmail: "sa@studio-artemis-app.com",
      privateKey: "line1\nline2",
    });
    expect(initializeApp).toHaveBeenCalledWith({
      projectId: "studio-artemis-app",
      credential: { serviceAccount: expect.any(Object) },
    });
  });

  it("passes no credential when running against the emulators", async () => {
    vi.stubEnv("FIRESTORE_EMULATOR_HOST", "127.0.0.1:8380");
    const { getAdminFirestore } = await import("@/lib/firebase/admin");
    const { initializeApp } = await import("firebase-admin/app");

    getAdminFirestore();

    expect(initializeApp).toHaveBeenCalledWith({
      projectId: "demo-studio-artemis",
    });
  });

  it("falls back to application default credentials", async () => {
    vi.stubEnv("FIREBASE_PROJECT_ID", "studio-artemis-app");
    const { getAdminAuth } = await import("@/lib/firebase/admin");
    const { initializeApp } = await import("firebase-admin/app");

    getAdminAuth();

    expect(initializeApp).toHaveBeenCalledWith({
      projectId: "studio-artemis-app",
      credential: { applicationDefault: true },
    });
  });

  it("reuses an app that is already initialized", async () => {
    const existingApp: App = { name: "[DEFAULT]", options: {} };
    const { getApps, initializeApp } = await import("firebase-admin/app");
    vi.mocked(getApps).mockReturnValueOnce([existingApp]);
    const { getAdminFirestore } = await import("@/lib/firebase/admin");

    expect(getAdminFirestore()).toEqual({ app: existingApp });
    expect(initializeApp).not.toHaveBeenCalled();
  });
});
