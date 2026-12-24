import "server-only";
import { getServerEnv } from "@/lib/env";
import { siteConfig } from "@/lib/site-config";

export type Email = {
  to: string;
  subject: string;
  // Plain text only, so nothing a visitor typed can turn into markup.
  text: string;
  replyTo?: string;
  // Plunk refuses a repeat of the same key for a day.
  idempotencyKey: string;
};

const plunkSendUrl = "https://next-api.useplunk.com/v1/send";
const timeoutMs = 10_000;

const htmlEntities: Record<string, string> = {
  "&": "&amp;",
  "<": "&lt;",
  ">": "&gt;",
  "{": "&#123;",
};

// Plunk takes only HTML, and runs it as a Liquid template. Encoding "{" too
// keeps "{{ }}" and "{% %}" in a visitor's message from being executed.
const toHtml = (text: string) =>
  text
    .replace(/[&<>{]/g, (character) => htmlEntities[character] ?? character)
    .replace(/\n/g, "<br>\n");

// Subjects run as templates too, but aren't HTML, so entities would show.
// A space splits the "{{" or "{%" instead.
const withoutTemplateTags = (subject: string) =>
  subject.replace(/\{(?=[{%])/g, "{ ");

/** Sends through Plunk, or does nothing while no key is set. */
export const sendEmail = async ({
  to,
  subject,
  text,
  replyTo,
  idempotencyKey,
}: Email): Promise<void> => {
  const { PLUNK_SECRET_KEY } = getServerEnv();
  if (!PLUNK_SECRET_KEY) return;

  const response = await fetch(plunkSendUrl, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${PLUNK_SECRET_KEY}`,
      "Content-Type": "application/json",
      "Idempotency-Key": idempotencyKey,
    },
    body: JSON.stringify({
      from: { name: siteConfig.name, email: siteConfig.email },
      to,
      subject: withoutTemplateTags(subject),
      body: toHtml(text),
      ...(replyTo && { reply: replyTo }),
    }),
    signal: AbortSignal.timeout(timeoutMs),
  });
  if (!response.ok) {
    throw new Error(
      `Plunk answered ${response.status}: ${await response.text()}`,
    );
  }
};
