import { describe, expect, it, vi } from "vitest";
import type { Email } from "@/lib/email/send-email";
import { createNotificationService } from "@/lib/services/notification-service";
import { aSignature } from "@/tests/support/agreement-fixtures";
import { buildProjectRequest } from "@/tests/support/billing-fixtures";

const setup = () => {
  const send = vi.fn<(email: Email) => Promise<void>>(async () => {});
  return { send, service: createNotificationService({ send }) };
};

describe("notifications", () => {
  it("tells the studio about a new message, ready to reply to", async () => {
    const { send, service } = setup();

    await service.requestReceived(
      buildProjectRequest({ phone: "256-555-0100", estimate: "Total: $599" }),
    );

    const [email] = send.mock.lastCall ?? [];
    expect(email).toMatchObject({
      to: "hello@studioartemis.io",
      subject: "New message from Grace Hopper",
      replyTo: "grace@example.com",
    });
    expect(email?.text).toContain("Phone: 256-555-0100");
    expect(email?.text).toContain("We need a new booking site.");
    expect(email?.text).toContain("Total: $599");
    expect(email?.text).toContain("/admin/requests/request-1");
  });

  it("says where the visitor came from, when it is known", async () => {
    const { send, service } = setup();

    await service.requestReceived(
      buildProjectRequest({
        referralSource: "outreach",
        campaign: { source: "visit", campaign: "calhoun" },
      }),
    );
    await service.requestReceived(buildProjectRequest());

    const [known, unknown] = send.mock.calls.map(([{ text }]) => text);
    expect(known).toContain("Heard about us: You called or visited me");
    expect(known).toContain("Campaign link: source visit, campaign calhoun");
    expect(unknown).not.toContain("Heard about us");
    expect(unknown).not.toContain("Campaign link");
  });

  it("keeps a name with a line break on one subject line", async () => {
    const { send, service } = setup();

    await service.requestReceived(
      buildProjectRequest({ name: "Grace\nHopper" }),
    );

    expect(send.mock.lastCall?.[0].subject).toBe(
      "New message from Grace Hopper",
    );
  });

  it("sends both sides the signed copy", async () => {
    const { send, service } = setup();

    await service.agreementSigned({ id: "request-1" }, aSignature());

    const emails = send.mock.calls.map(([email]) => email);
    expect(emails.map(({ to }) => to)).toEqual([
      "grace@example.com",
      "hello@studioartemis.io",
    ]);
    for (const { text } of emails) {
      expect(text).toContain("These are the signed words.");
    }
  });

  it("logs a failed email instead of failing what the visitor did", async () => {
    const logged = vi.spyOn(console, "error").mockImplementation(() => {});
    const { send, service } = setup();
    send.mockRejectedValue(new Error("down"));

    await expect(
      service.requestReceived(buildProjectRequest()),
    ).resolves.toBeUndefined();
    expect(logged).toHaveBeenCalledWith(
      "Could not send an email",
      "request-received-request-1",
      expect.any(Error),
    );
    logged.mockRestore();
  });
});
