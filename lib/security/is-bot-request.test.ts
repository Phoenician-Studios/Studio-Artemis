// @vitest-environment node
import { beforeEach, describe, expect, it, vi } from "vitest";
import { isBotRequest } from "@/lib/security/is-bot-request";

const checkBotId = vi.hoisted(() => vi.fn());
const clientEnv = vi.hoisted(() => ({ NEXT_PUBLIC_BOT_PROTECTION: true }));

vi.mock("botid/server", () => ({ checkBotId }));
vi.mock("@/lib/env", () => ({ clientEnv }));

beforeEach(() => {
  vi.clearAllMocks();
  clientEnv.NEXT_PUBLIC_BOT_PROTECTION = true;
});

describe("isBotRequest", () => {
  it.each([true, false])("answers BotID's verdict: %s", async (isBot) => {
    checkBotId.mockResolvedValue({ isBot });

    expect(await isBotRequest()).toBe(isBot);
  });

  it("skips the check off Vercel, where BotID can't run", async () => {
    clientEnv.NEXT_PUBLIC_BOT_PROTECTION = false;

    expect(await isBotRequest()).toBe(false);
    expect(checkBotId).not.toHaveBeenCalled();
  });

  it("lets the request through when the check fails", async () => {
    vi.spyOn(console, "error").mockImplementation(() => undefined);
    checkBotId.mockRejectedValue(new Error("UNAVAILABLE"));

    expect(await isBotRequest()).toBe(false);
  });
});
