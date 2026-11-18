// @vitest-environment node
import { beforeEach, describe, expect, it, vi } from "vitest";
import { AnthropicNotConfiguredError } from "@/lib/anthropic/errors";
import {
  DemoChatAccessError,
  DemoMinutesSpentError,
} from "@/lib/services/demo-access-errors";

const chats = vi.hoisted(() => ({ startChat: vi.fn() }));
const getDemoChatService = vi.hoisted(() => vi.fn(() => chats));
const getCurrentUser = vi.hoisted(() => vi.fn());

vi.mock("@/lib/services/demo-chat-service", () => ({ getDemoChatService }));
vi.mock("@/lib/auth/current-user", () => ({ getCurrentUser }));

const { POST } = await import("@/app/api/receptionist/chats/route");

const siteOrigin = "http://localhost:3000";
const token = "t".repeat(43);

const startRequest = ({
  body,
  origin = siteOrigin,
}: { body?: string; origin?: string } = {}) =>
  POST(
    new Request(`${siteOrigin}/api/receptionist/chats`, {
      method: "POST",
      headers: {
        origin,
        "content-type": "application/json",
        "x-forwarded-for": "1.2.3.4",
      },
      body,
    }),
  );

beforeEach(() => {
  vi.clearAllMocks();
  getDemoChatService.mockImplementation(() => chats);
  getCurrentUser.mockResolvedValue({ uid: "grace-uid", isAdmin: false });
  chats.startChat.mockResolvedValue({ callId: "call-id", greeting: "Hi!" });
});

describe("POST /api/receptionist/chats", () => {
  it("starts a chat under the signed-in user's account", async () => {
    const response = await startRequest();

    expect(response.status).toBe(201);
    expect(await response.json()).toEqual({
      callId: "call-id",
      greeting: "Hi!",
    });
    expect(chats.startChat).toHaveBeenCalledWith({
      credential: { kind: "account", uid: "grace-uid" },
      clientKey: "1.2.3.4",
    });
  });

  it("starts a chat under the link token in the body", async () => {
    getCurrentUser.mockResolvedValue(undefined);

    const response = await startRequest({ body: JSON.stringify({ token }) });

    expect(response.status).toBe(201);
    expect(chats.startChat).toHaveBeenCalledWith({
      credential: { kind: "link", token },
      clientKey: "1.2.3.4",
    });
  });

  it("ignores any grant the client names", async () => {
    await startRequest({ body: JSON.stringify({ grantId: "someone-else" }) });

    expect(chats.startChat).toHaveBeenCalledWith({
      credential: { kind: "account", uid: "grace-uid" },
      clientKey: "1.2.3.4",
    });
  });

  it("answers 401 without a session or token", async () => {
    getCurrentUser.mockResolvedValue(undefined);

    const response = await startRequest();

    expect(response.status).toBe(401);
    expect(chats.startChat).not.toHaveBeenCalled();
  });

  it("answers 403 without chat access, and 409 once the minutes are spent", async () => {
    chats.startChat.mockRejectedValueOnce(new DemoChatAccessError());
    expect((await startRequest()).status).toBe(403);

    chats.startChat.mockRejectedValueOnce(new DemoMinutesSpentError());
    const spent = await startRequest();
    expect(spent.status).toBe(409);
    expect(await spent.json()).toEqual({
      error: "This demo has used all its minutes. Ask us for more time.",
    });
  });

  it("rejects cross-site requests and bad bodies", async () => {
    expect(
      (await startRequest({ origin: "https://evil.example" })).status,
    ).toBe(403);
    expect(
      (await startRequest({ body: JSON.stringify({ token: 42 }) })).status,
    ).toBe(400);
    expect(chats.startChat).not.toHaveBeenCalled();
  });

  it("answers 503 while the receptionist isn't configured", async () => {
    getDemoChatService.mockImplementation(() => {
      throw new AnthropicNotConfiguredError("ANTHROPIC_API_KEY");
    });

    expect((await startRequest()).status).toBe(503);
  });
});
