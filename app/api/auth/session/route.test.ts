// @vitest-environment node
import { NextRequest } from "next/server";
import { beforeEach, describe, expect, it, vi } from "vitest";

const authService = vi.hoisted(() => ({
  createSession: vi.fn<(idToken: string) => Promise<string>>(),
  endSession: vi.fn<(cookie: string) => Promise<void>>(),
}));

vi.mock("@/lib/services/auth-service", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/lib/services/auth-service")>()),
  getAuthService: () => authService,
}));

const { DELETE, POST } = await import("@/app/api/auth/session/route");
const { AuthenticationError } = await import("@/lib/services/auth-service");

const siteOrigin = "http://localhost:3000";
const sessionUrl = `${siteOrigin}/api/auth/session`;

const postRequest = (body: string, origin = siteOrigin) =>
  new NextRequest(sessionUrl, {
    method: "POST",
    headers: { origin, "content-type": "application/json" },
    body,
  });

const deleteRequest = ({
  origin = siteOrigin,
  cookie,
}: { origin?: string; cookie?: string } = {}) =>
  new NextRequest(sessionUrl, {
    method: "DELETE",
    headers: { origin, ...(cookie ? { cookie: `session=${cookie}` } : {}) },
  });

beforeEach(() => {
  authService.createSession.mockReset();
  authService.endSession.mockReset();
});

describe("POST /api/auth/session", () => {
  it("sets an httpOnly session cookie", async () => {
    authService.createSession.mockResolvedValue("session-cookie");

    const response = await POST(
      postRequest(JSON.stringify({ idToken: "id-token" })),
    );

    expect(response.status).toBe(204);
    expect(authService.createSession).toHaveBeenCalledWith("id-token");
    const setCookie = response.headers.get("set-cookie") ?? "";
    expect(setCookie).toContain("session=session-cookie");
    expect(setCookie).toContain("HttpOnly");
    expect(setCookie).toContain("SameSite=lax");
    expect(setCookie).toContain("Path=/");
    expect(setCookie).toContain("Max-Age=432000");
  });

  it("rejects a cross-site request", async () => {
    const response = await POST(
      postRequest(
        JSON.stringify({ idToken: "id-token" }),
        "https://evil.example",
      ),
    );

    expect(response.status).toBe(403);
    expect(authService.createSession).not.toHaveBeenCalled();
  });

  it.each(["not json", JSON.stringify({})])(
    "rejects a malformed body: %s",
    async (body) => {
      const response = await POST(postRequest(body));

      expect(response.status).toBe(400);
      expect(authService.createSession).not.toHaveBeenCalled();
    },
  );

  it("rejects a token the service won't accept", async () => {
    authService.createSession.mockRejectedValue(
      new AuthenticationError("The ID token is invalid."),
    );

    const response = await POST(
      postRequest(JSON.stringify({ idToken: "bad" })),
    );

    expect(response.status).toBe(401);
    expect(response.headers.get("set-cookie")).toBeNull();
  });
});

describe("DELETE /api/auth/session", () => {
  it("ends the session and clears the cookie", async () => {
    const response = await DELETE(deleteRequest({ cookie: "session-cookie" }));

    expect(response.status).toBe(204);
    expect(authService.endSession).toHaveBeenCalledWith("session-cookie");
    expect(response.headers.get("set-cookie")).toMatch(
      /^session=;.*Expires=Thu, 01 Jan 1970/,
    );
  });

  it("still clears the cookie when revoking fails", async () => {
    authService.endSession.mockRejectedValue(new Error("network down"));
    vi.spyOn(console, "error").mockImplementation(() => undefined);

    const response = await DELETE(deleteRequest({ cookie: "session-cookie" }));

    expect(response.status).toBe(204);
    expect(response.headers.get("set-cookie")).toMatch(/^session=;/);
  });

  it("clears nothing server-side when there is no cookie", async () => {
    const response = await DELETE(deleteRequest());

    expect(response.status).toBe(204);
    expect(authService.endSession).not.toHaveBeenCalled();
  });

  it("rejects a cross-site request", async () => {
    const response = await DELETE(
      deleteRequest({
        origin: "https://evil.example",
        cookie: "session-cookie",
      }),
    );

    expect(response.status).toBe(403);
    expect(authService.endSession).not.toHaveBeenCalled();
  });
});
