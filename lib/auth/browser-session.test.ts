import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@/lib/firebase/client-auth", () => ({
  getPasswordIdToken: vi.fn(async () => "password-token"),
  getNewAccountIdToken: vi.fn(async () => "new-account-token"),
  getGoogleIdToken: vi.fn(async () => "google-token"),
}));

const {
  SessionRequestError,
  endSession,
  signInWithGoogle,
  signInWithPassword,
  signUpWithPassword,
} = await import("@/lib/auth/browser-session");

const fetchMock = vi.fn<typeof fetch>();

beforeEach(() => {
  fetchMock.mockResolvedValue(new Response(null, { status: 204 }));
  vi.stubGlobal("fetch", fetchMock);
});

afterEach(() => {
  vi.unstubAllGlobals();
});

const expectSessionStartedWith = (idToken: string) =>
  expect(fetchMock).toHaveBeenCalledWith("/api/auth/session", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ idToken }),
  });

describe("browser session", () => {
  it("starts a session after a password sign-in", async () => {
    await signInWithPassword({ email: "ada@example.com", password: "secret" });

    expectSessionStartedWith("password-token");
  });

  it("starts a session after creating an account", async () => {
    await signUpWithPassword({
      name: "Ada",
      email: "ada@example.com",
      password: "correct horse",
    });

    expectSessionStartedWith("new-account-token");
  });

  it("starts a session after a Google sign-in", async () => {
    await signInWithGoogle();

    expectSessionStartedWith("google-token");
  });

  it("throws when the server refuses the session", async () => {
    fetchMock.mockResolvedValue(new Response(null, { status: 401 }));

    await expect(signInWithGoogle()).rejects.toBeInstanceOf(
      SessionRequestError,
    );
  });

  it("ends the session", async () => {
    await endSession();

    expect(fetchMock).toHaveBeenCalledWith("/api/auth/session", {
      method: "DELETE",
    });
  });

  it("throws when sign-out fails", async () => {
    fetchMock.mockResolvedValue(new Response(null, { status: 500 }));

    await expect(endSession()).rejects.toBeInstanceOf(SessionRequestError);
  });
});
