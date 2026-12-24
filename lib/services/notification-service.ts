import "server-only";
import { absoluteUrl } from "@/lib/absolute-url";
import { signedAgreementText } from "@/lib/agreements/agreement-text";
import {
  describeCampaign,
  referralSourceLabel,
} from "@/lib/content/lead-sources";
import { sendEmail, type Email } from "@/lib/email/send-email";
import { adminRequestHref, portalRequestHref } from "@/lib/routes";
import { siteConfig } from "@/lib/site-config";
import type { AgreementSignature, ProjectRequest } from "@/lib/types/models";

type NotificationServiceDependencies = {
  send: (email: Email) => Promise<void>;
};

// A subject is one line, and names are typed by visitors.
const onOneLine = (text: string) => text.replace(/\s+/g, " ");

const newMessageText = (request: ProjectRequest) =>
  [
    [
      `Name: ${request.name}`,
      `Email: ${request.email}`,
      request.phone && `Phone: ${request.phone}`,
      request.referralSource &&
        `Heard about us: ${referralSourceLabel(request.referralSource)}`,
      request.campaign &&
        `Campaign link: ${describeCampaign(request.campaign)}`,
    ]
      .filter(Boolean)
      .join("\n"),
    request.problem,
    request.estimate && `Price from the calculator:\n${request.estimate}`,
    `Open it: ${absoluteUrl(adminRequestHref(request.id))}`,
  ]
    .filter(Boolean)
    .join("\n\n");

// An email is a copy of something already stored, so a failed one is logged
// and never undoes or blocks what the visitor did.
export const createNotificationService = ({
  send,
}: NotificationServiceDependencies) => {
  const sendSafely = async (email: Email) => {
    try {
      await send(email);
    } catch (error) {
      // Apart from the message, which console.error reads as a format string.
      console.error("Could not send an email", email.idempotencyKey, error);
    }
  };

  const requestReceived = (request: ProjectRequest) =>
    sendSafely({
      to: siteConfig.email,
      subject: onOneLine(`New message from ${request.name}`),
      text: newMessageText(request),
      replyTo: request.email,
      idempotencyKey: `request-received-${request.id}`,
    });

  const agreementSigned = async (
    { id }: Pick<ProjectRequest, "id">,
    signature: AgreementSignature,
  ) => {
    const copy = signedAgreementText(signature);
    await Promise.all([
      sendSafely({
        to: signature.email,
        subject: `Your signed agreement with ${siteConfig.name}`,
        text: `Thank you. Here is your copy of the agreement you signed. You can also find it, and pay, in your portal: ${absoluteUrl(portalRequestHref(id))}\n\n\n${copy}`,
        replyTo: siteConfig.email,
        idempotencyKey: `agreement-signed-client-${id}`,
      }),
      sendSafely({
        to: siteConfig.email,
        subject: onOneLine(`${signature.name} signed their agreement`),
        text: `Open it: ${absoluteUrl(adminRequestHref(id))}\n\n\n${copy}`,
        replyTo: signature.email,
        idempotencyKey: `agreement-signed-studio-${id}`,
      }),
    ]);
  };

  return { requestReceived, agreementSigned };
};

export type NotificationService = ReturnType<typeof createNotificationService>;

export const getNotificationService = (): NotificationService =>
  createNotificationService({ send: sendEmail });
