// @vitest-environment node
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

type AuthStub = { emulatorConfig: object | null };

const authStub: AuthStub = { emulatorConfig: null };

vi.mock("firebase/app", () => ({
  getApps: vi.fn(() => []),
  getApp: vi.fn(),
  initializeApp: vi.fn((options: unknown) => ({ options })),
}));

vi.mock("firebase/app-check", () => ({
  initializeAppCheck: vi.fn(),
  ReCaptchaEnterpriseProvider: class ReCaptchaEnterpriseProvider {
    constructor(readonly siteKey: string) {}
  },
}));

vi.mock("firebase/auth", () => ({
  getAuth: vi.fn(() => authStub),
  connectAuthEmulator: vi.fn(() => {
    authStub.emulatorConfig = {};
  }),
}));

const loadClient = async (projectId: string, recaptchaSiteKey = "") => {
  vi.stubEnv("NEXT_PUBLIC_FIREBASE_PROJECT_ID", projectId);
  vi.stubEnv("NEXT_PUBLIC_RECAPTCHA_SITE_KEY", recaptchaSiteKey);
  vi.resetModules();
  return import("@/lib/firebase/client");
};

beforeEach(() => {
  authStub.emulatorConfig = null;
  vi.clearAllMocks();
});

afterEach(() => {
  vi.unstubAllEnvs();
});

describe("getClientAuth", () => {
  it("connects to the auth emulator for the demo project", async () => {
    const { getClientAuth } = await loadClient("demo-studio-artemis");
    const { connectAuthEmulator } = await import("firebase/auth");

    getClientAuth();

    expect(connectAuthEmulator).toHaveBeenCalledWith(
      authStub,
      "http://127.0.0.1:9399",
      { disableWarnings: true },
    );
  });

  it("connects to the emulator only once", async () => {
    const { getClientAuth } = await loadClient("demo-studio-artemis");
    const { connectAuthEmulator } = await import("firebase/auth");

    getClientAuth();
    getClientAuth();

    expect(connectAuthEmulator).toHaveBeenCalledTimes(1);
  });

  it("talks to the real project when one is configured", async () => {
    const { getClientAuth } = await loadClient("studio-artemis-app");
    const { initializeApp } = await import("firebase/app");
    const { connectAuthEmulator } = await import("firebase/auth");

    getClientAuth();

    expect(connectAuthEmulator).not.toHaveBeenCalled();
    expect(initializeApp).toHaveBeenCalledWith(
      expect.objectContaining({ projectId: "studio-artemis-app" }),
    );
  });
});

describe("App Check", () => {
  it("attests the real project with reCAPTCHA Enterprise", async () => {
    const { getClientAuth } = await loadClient(
      "studio-artemis-app",
      "site-key",
    );
    const { initializeAppCheck, ReCaptchaEnterpriseProvider } =
      await import("firebase/app-check");

    getClientAuth();

    expect(initializeAppCheck).toHaveBeenCalledTimes(1);
    expect(initializeAppCheck).toHaveBeenCalledWith(
      expect.objectContaining({
        options: expect.objectContaining({ projectId: "studio-artemis-app" }),
      }),
      {
        provider: new ReCaptchaEnterpriseProvider("site-key"),
        isTokenAutoRefreshEnabled: true,
      },
    );
  });

  it("stays off until a site key is configured", async () => {
    const { getClientAuth } = await loadClient("studio-artemis-app");
    const { initializeAppCheck } = await import("firebase/app-check");

    getClientAuth();

    expect(initializeAppCheck).not.toHaveBeenCalled();
  });

  // The emulators don't check App Check tokens, and reCAPTCHA would reject
  // localhost test runs.
  it("stays off against the emulators", async () => {
    const { getClientAuth } = await loadClient(
      "demo-studio-artemis",
      "site-key",
    );
    const { initializeAppCheck } = await import("firebase/app-check");

    getClientAuth();

    expect(initializeAppCheck).not.toHaveBeenCalled();
  });
});
