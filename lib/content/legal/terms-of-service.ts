import type { LegalDocument } from "@/lib/content/legal/types";
import { routes } from "@/lib/routes";

// Copy matches docs/design/Terms.dc.html; change both together.
export const termsOfService: LegalDocument = {
  title: "Terms of Service",
  description:
    "The terms that govern your use of studioartemis.io and the design, development and AI assistant services provided by Studio Artemis LLC.",
  path: routes.terms,
  effectiveDate: "2026-12-24",
  intro: [
    {
      kind: "paragraph",
      text: 'These Terms govern your use of studioartemis.io and any services provided by Studio Artemis LLC ("Studio Artemis," "we," "us"), an Alabama limited liability company. By using the site or engaging our services, you agree to these Terms.',
    },
  ],
  sections: [
    {
      heading: "1. Services and project agreements",
      blocks: [
        {
          kind: "paragraph",
          text: 'We provide website, web application, mobile app and AI assistant design, development and support. The scope, deliverables, timeline and price of each project are set out in a written proposal or statement of work ("SOW"). If an SOW conflicts with these Terms, the SOW controls for that project.',
        },
      ],
    },
    {
      heading: "2. Quotes and pricing",
      blocks: [
        {
          kind: "paragraph",
          text: "Prices on our website are starting points, not offers. A quote is valid for 30 days. Work outside the agreed scope is billed separately after you approve a change order.",
        },
      ],
    },
    {
      heading: "3. Payment",
      blocks: [
        {
          kind: "list",
          items: [
            {
              text: "Projects quoted at $1,000 or less, such as a landing page, are paid in full before work begins. Larger projects require a non-refundable deposit of 50% before work begins, with the balance due at the milestones in the SOW.",
            },
            {
              text: "Instead of the schedule above, you can ask us in writing, before your first payment, to split a one-time project price into 3 monthly payments. The first is non-refundable and due before work begins, and the others are due one and two months later, even if the work is finished sooner. We charge no interest or added fees for this, but the late fee below applies to a payment you miss. Monthly plans are billed separately.",
            },
            {
              text: "Invoices are due within 15 days. Late balances may pause work and accrue a late fee of 1.5% per month or the maximum allowed by law, whichever is lower.",
            },
            {
              text: "Monthly plans (website hosting, care plans, AI assistants and ads management) bill in advance and renew automatically until cancelled. You can cancel at any time from your client portal; the plan, and the services it covers, end when the month you have already paid for runs out, with no further charges and no refund for that month.",
            },
            {
              text: "Website hosting is required. Every website we build runs on our servers and needs a hosting plan for as long as it is online. Care Pro and pay-monthly websites include hosting, so you do not pay for it twice. If you cancel hosting and no other plan includes it, your website goes offline when the month you have already paid for runs out. All other monthly plans are optional.",
            },
            {
              text: "Pay-monthly websites need no deposit. They bill monthly in advance for a minimum term of 12 months. If you cancel before the 12th payment, you can pay the remaining months to keep the site; otherwise we take the site offline and it remains ours.",
            },
            {
              text: "Prices exclude sales tax. Proposals, SOWs and invoices list each service, such as design, engineering, integration, deployment, hosting, care and AI assistant service, as a separate line. Hosting, care plans and AI assistants are managed services we run for you; no software is sold or transferred with them. If you ask us to hand over source code, app files or a template for you to host yourself, that transfer is billed as its own line, with Alabama state and local sales tax where the law requires it.",
            },
          ],
        },
      ],
    },
    {
      heading: "4. Your responsibilities",
      blocks: [
        {
          kind: "paragraph",
          text: "You agree to provide content, feedback, access and approvals on time, and you confirm that you have the rights to everything you give us. Delays on your side may shift the timeline and fees.",
        },
      ],
    },
    {
      heading: "5. Intellectual property",
      blocks: [
        {
          kind: "paragraph",
          text: "Once paid in full, you own the final deliverables created specifically for you. For a pay-monthly website, that happens with the 12th monthly payment. We keep ownership of our pre-existing code, tools and know-how and grant you a perpetual license to use them as part of your deliverables. Open-source and third-party components remain under their own licenses. Unless you ask us not to in writing, we may show the finished work in our portfolio.",
        },
      ],
    },
    {
      heading: "6. Third-party services and AI",
      blocks: [
        {
          kind: "paragraph",
          text: "Projects may rely on outside services such as hosting, app stores, payment processors, telephony and AI model providers. We are not responsible for their outages, pricing changes or policies, and their fees are your responsibility unless the SOW says otherwise. AI assistants can make mistakes; you are responsible for reviewing their configuration and for how you use their output, including any required call-recording or consent notices.",
        },
      ],
    },
    {
      heading: "7. Warranties",
      blocks: [
        {
          kind: "paragraph",
          text: 'We will perform services in a professional manner and fix defects in our work reported within 30 days of launch at no charge. Except as stated here, services and the website are provided "as is," without other warranties, express or implied.',
        },
      ],
    },
    {
      heading: "8. Limitation of liability",
      blocks: [
        {
          kind: "paragraph",
          text: "To the fullest extent permitted by law, Studio Artemis is not liable for indirect, incidental or consequential damages, or for lost profits or data. Our total liability for any claim is limited to the amount you paid us for the services giving rise to the claim in the 12 months before it arose.",
        },
      ],
    },
    {
      heading: "9. Termination",
      blocks: [
        {
          kind: "paragraph",
          text: "Either party may end a project with written notice. You will pay for work completed up to the termination date, and we will hand over the paid-for work in its current state.",
        },
      ],
    },
    {
      heading: "10. Confidentiality",
      blocks: [
        {
          kind: "paragraph",
          text: "Each party will keep the other's non-public business information confidential and use it only to carry out the project.",
        },
      ],
    },
    {
      heading: "11. Governing law",
      blocks: [
        {
          kind: "paragraph",
          text: "These Terms are governed by the laws of the State of Alabama. Any dispute will be resolved in the state or federal courts serving Calhoun County, Alabama, unless the parties agree to mediation first.",
        },
      ],
    },
    {
      heading: "12. Changes",
      blocks: [
        {
          kind: "paragraph",
          text: "We may update these Terms. Changes do not affect a signed SOW already in progress.",
        },
      ],
    },
    { heading: "Contact", blocks: [{ kind: "contact" }] },
  ],
};
