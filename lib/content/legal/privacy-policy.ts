import type { LegalDocument } from "@/lib/content/legal/types";
import { routes } from "@/lib/routes";

// Copy started from docs/design/Privacy.dc.html.
export const privacyPolicy: LegalDocument = {
  title: "Privacy Policy",
  description:
    "How Studio Artemis collects, uses and shares information when you visit our site, contact us, or use an AI assistant we operate.",
  path: routes.privacy,
  effectiveDate: "2026-12-24",
  intro: [
    {
      kind: "paragraph",
      text: 'This Privacy Policy explains how Studio Artemis LLC ("Studio Artemis," "we," "us"), an Alabama limited liability company based in Jacksonville, Alabama, collects, uses and shares information when you visit studioartemis.io, contact us, or use an AI assistant we operate.',
    },
  ],
  sections: [
    {
      heading: "Information we collect",
      blocks: [
        {
          kind: "list",
          items: [
            {
              lead: "Information you give us:",
              text: "name, email, phone number, message, how you heard about us, project details and any price calculator picks you submit through our contact form or by email.",
            },
            {
              lead: "Agreements you sign:",
              text: "the name you type, your account email, the date and time, and the exact wording you signed.",
            },
            {
              lead: "AI assistant conversations:",
              text: "messages, call audio, transcripts and contact details shared with a chat or phone assistant on our site.",
            },
            {
              lead: "Automatically collected data:",
              text: "IP address, browser and device type, pages viewed, referring site, clicks on our phone and booking links, and the campaign tags in the link you followed, collected through cookies and similar tools.",
            },
          ],
        },
      ],
    },
    {
      heading: "How we use information",
      blocks: [
        {
          kind: "list",
          items: [
            {
              text: "To respond to inquiries, prepare quotes and deliver services.",
            },
            {
              text: "To operate, secure and improve our website and assistants.",
            },
            {
              text: "To send project updates and, if you opt in, occasional news. You can unsubscribe at any time.",
            },
            {
              text: "To comply with legal obligations and enforce our agreements.",
            },
          ],
        },
        {
          kind: "paragraph",
          text: "We do not sell your personal information.",
        },
      ],
    },
    {
      heading: "How we share information",
      blocks: [
        {
          kind: "paragraph",
          text: "We share information only with service providers who help us run our business, such as hosting, email, analytics, scheduling, telephony and AI model providers, under terms that limit their use of it. We may also disclose information if required by law, to protect our rights, or as part of a merger or sale of the business.",
        },
      ],
    },
    {
      heading: "AI assistants we build for clients",
      blocks: [
        {
          kind: "paragraph",
          text: "When we build or operate an assistant for a client, we process the data it collects on that client's behalf and under their instructions. The client's own privacy policy governs that data. Questions about it should go to the client first.",
        },
      ],
    },
    {
      heading: "Cookies",
      blocks: [
        {
          kind: "paragraph",
          text: "We use essential cookies to run the site and analytics cookies from Google Analytics to understand how it is used. Google Analytics runs only on our public pages, and we never send it your name, email, phone number or message. You can block or delete cookies in your browser settings; some features may not work without them.",
        },
      ],
    },
    {
      heading: "Data retention and security",
      blocks: [
        {
          kind: "paragraph",
          text: "We keep information only as long as needed for the purposes above or as required by law, then delete or anonymize it. We use reasonable technical and organizational safeguards, but no method of transmission or storage is completely secure.",
        },
      ],
    },
    {
      heading: "Your choices and rights",
      blocks: [
        {
          kind: "paragraph",
          text: "You may ask us to access, correct or delete your personal information, or to stop sending marketing email, by contacting us below. Depending on where you live, you may have additional rights under state privacy laws, and we will honor requests as those laws require.",
        },
      ],
    },
    {
      heading: "Children",
      blocks: [
        {
          kind: "paragraph",
          text: "Our services are not directed to children under 13, and we do not knowingly collect their personal information.",
        },
      ],
    },
    {
      heading: "Changes",
      blocks: [
        {
          kind: "paragraph",
          text: "We may update this policy from time to time. The effective date above shows when it last changed.",
        },
      ],
    },
    { heading: "Contact us", blocks: [{ kind: "contact" }] },
  ],
};
