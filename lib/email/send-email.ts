import "server-only";
import { getServerEnv } from "@/lib/env";

export type Email = {
  to: string;
  subject: string;
  // Plain text only, so nothing a visitor typed can turn into markup.
  text: string;
  replyTo?: string;
  // Resend drops a repeat of the same key for a day.
  idempotencyKey: string;
};

const resendEmailsUrl = "https://api.resend.com/emails";
const timeoutMs = 10_000;

/** Sends through Resend, or does nothing while no key is set. */
export const sendEmail = async ({
  to,
  subject,
  text,
  replyTo,
  idempotencyKey,
}: Email): Promise<void> => {
  const { RESEND_API_KEY, EMAIL_FROM } = getServerEnv();
  if (!RESEND_API_KEY) return;

  const response = await fetch(resendEmailsUrl, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${RESEND_API_KEY}`,
      "Content-Type": "application/json",
      "Idempotency-Key": idempotencyKey,
    },
    body: JSON.stringify({
      from: EMAIL_FROM,
      to,
      subject,
      text,
      ...(replyTo && { reply_to: replyTo }),
    }),
    signal: AbortSignal.timeout(timeoutMs),
  });
  if (!response.ok) {
    throw new Error(
      `Resend answered ${response.status}: ${await response.text()}`,
    );
  }
};
