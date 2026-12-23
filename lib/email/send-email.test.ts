// @vitest-environment node
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { sendEmail, type Email } from "@/lib/email/send-email";

const email: Email = {
  to: "grace@example.com",
  subject: "Hello",
  text: "Hi Grace",
  replyTo: "hello@studioartemis.io",
  idempotencyKey: "hello-1",
};

const fetchMock = vi.fn<typeof fetch>();

describe("sendEmail", () => {
  beforeEach(() => {
    fetchMock.mockReset().mockResolvedValue(new Response("{}"));
    vi.stubGlobal("fetch", fetchMock);
  });
  afterEach(() => {
    vi.unstubAllGlobals();
    vi.unstubAllEnvs();
  });

  it("sends through Resend", async () => {
    vi.stubEnv("RESEND_API_KEY", "re_test");

    await sendEmail(email);

    const [url, init] = fetchMock.mock.lastCall ?? [];
    expect(url).toBe("https://api.resend.com/emails");
    expect(init?.headers).toMatchObject({
      Authorization: "Bearer re_test",
      "Idempotency-Key": "hello-1",
    });
    expect(JSON.parse(String(init?.body))).toEqual({
      from: "Studio Artemis <hello@studioartemis.io>",
      to: "grace@example.com",
      subject: "Hello",
      text: "Hi Grace",
      reply_to: "hello@studioartemis.io",
    });
  });

  it("sends nothing until a key is set", async () => {
    vi.stubEnv("RESEND_API_KEY", "");

    await sendEmail(email);

    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("reports what Resend refused", async () => {
    vi.stubEnv("RESEND_API_KEY", "re_test");
    fetchMock.mockResolvedValue(
      new Response("domain not verified", { status: 403 }),
    );

    await expect(sendEmail(email)).rejects.toThrow(
      "Resend answered 403: domain not verified",
    );
  });
});
