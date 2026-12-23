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

  it("sends through Plunk", async () => {
    vi.stubEnv("PLUNK_SECRET_KEY", "sk_test");

    await sendEmail(email);

    const [url, init] = fetchMock.mock.lastCall ?? [];
    expect(url).toBe("https://next-api.useplunk.com/v1/send");
    expect(init?.headers).toMatchObject({
      Authorization: "Bearer sk_test",
      "Idempotency-Key": "hello-1",
    });
    expect(JSON.parse(String(init?.body))).toEqual({
      from: { name: "Studio Artemis", email: "hello@studioartemis.io" },
      to: "grace@example.com",
      subject: "Hello",
      body: "Hi Grace",
      reply: "hello@studioartemis.io",
    });
  });

  // Plunk reads the body as HTML, and both fields as Liquid templates.
  it("keeps typed markup and template code as plain text", async () => {
    vi.stubEnv("PLUNK_SECRET_KEY", "sk_test");

    await sendEmail({
      ...email,
      subject: "From {{email}} & {% if x %}{{{y}}}",
      text: "<b>Hi</b> & bye\n{{unsubscribeUrl}}\n\n{% assign x = 1 %}",
    });

    const { subject, body } = JSON.parse(
      String(fetchMock.mock.lastCall?.[1]?.body),
    );
    expect(subject).toBe("From { {email}} & { % if x %}{ { {y}}}");
    expect(body).toBe(
      "&lt;b&gt;Hi&lt;/b&gt; &amp; bye<br>\n&#123;&#123;unsubscribeUrl}}<br>\n<br>\n&#123;% assign x = 1 %}",
    );
  });

  it("sends nothing until a key is set", async () => {
    vi.stubEnv("PLUNK_SECRET_KEY", "");

    await sendEmail(email);

    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("reports what Plunk refused", async () => {
    vi.stubEnv("PLUNK_SECRET_KEY", "sk_test");
    fetchMock.mockResolvedValue(
      new Response("domain not verified", { status: 403 }),
    );

    await expect(sendEmail(email)).rejects.toThrow(
      "Plunk answered 403: domain not verified",
    );
  });
});
