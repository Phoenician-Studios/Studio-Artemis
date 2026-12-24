import { paymentScheduleOf } from "@/lib/agreements/first-payment";
import { formatEffectiveDate } from "@/lib/content/legal/format-effective-date";
import { termsOfService } from "@/lib/content/legal/terms-of-service";
import { formatUsd } from "@/lib/format/currency";
import {
  installmentCount,
  splitIntoInstallments,
} from "@/lib/pricing/installments";
import { siteConfig } from "@/lib/site-config";
import type {
  Agreement,
  AgreementDocument,
  AgreementLine,
  ProjectRequest,
} from "@/lib/types/models";
import { totalOf } from "@/lib/validation/payment-request";

type Section = AgreementDocument["sections"][number];
type Block = Section["blocks"][number];

const paragraph = (text: string): Block => ({ kind: "paragraph", text });

const priceList = (
  lines: readonly AgreementLine[],
  suffix: string,
  totalLabel: string,
): Block => ({
  kind: "list",
  items: [
    ...lines.map(({ name, amount }) => ({
      lead: `${name}:`,
      text: `${formatUsd(amount)}${suffix}`,
    })),
    { lead: `${totalLabel}:`, text: `${formatUsd(totalOf(lines))}${suffix}` },
  ],
});

const partiesSection = ({
  name,
  company,
  email,
}: Pick<ProjectRequest, "name" | "company" | "email">): Block[] => [
  paragraph(
    `This agreement is between ${siteConfig.legalName}, an Alabama limited liability company ("Studio Artemis," "we," "us"), and ${name}${company ? `, on behalf of ${company}` : ""} (${email}) ("you").`,
  ),
  paragraph(
    `Our Terms of Service, effective ${formatEffectiveDate(termsOfService.effectiveDate)}, are part of this agreement. This agreement is the statement of work they describe. If the two conflict, this agreement controls for this project.`,
  ),
];

const paymentParagraph = (agreement: Agreement) => {
  const { firstCents, balanceCents } = paymentScheduleOf(agreement);
  return balanceCents === 0
    ? `The full ${formatUsd(firstCents)} is due before we begin work.`
    : `A non-refundable deposit of ${formatUsd(firstCents)} is due before we begin work. The remaining ${formatUsd(balanceCents)} is due when the work is finished and before it goes live.`;
};

const installmentsParagraph = ({ oneTimeLines }: Agreement) => {
  const [first, second, last] = splitIntoInstallments(totalOf(oneTimeLines));
  return `If you prefer, tell us in writing before you make the first payment, and you can pay the one-time price in ${installmentCount} monthly payments, with no interest or added fees: ${formatUsd(first)} before we begin work, ${formatUsd(second)} one month later and ${formatUsd(last)} two months later. The first payment is non-refundable. This replaces the payment schedule above. The payments are due on those dates even if the work is finished sooner, and the late fee in the Terms of Service applies to one you miss.`;
};

const oneTimeBlocks = (agreement: Agreement): Block[] => [
  priceList(agreement.oneTimeLines, "", "One-time total"),
  paragraph(paymentParagraph(agreement)),
  paragraph(installmentsParagraph(agreement)),
  paragraph("Prices do not include sales tax, which is added where required."),
];

const hostingParagraph =
  "Every website we build runs on our servers and needs hosting for as long as it is online. Hosting comes from the website hosting service or from Care Pro, which includes it. If you cancel hosting and no other service includes it, your website goes offline when the month you have paid for runs out.";

const monthlyBlocks = (agreement: Agreement): Block[] => [
  priceList(agreement.monthlyLines, " a month", "Monthly total"),
  paragraph(
    "Billing for each monthly service starts when that service goes live. It is billed in advance and renews every month until you cancel, which you can do at any time from your client portal. A cancelled service runs until the end of the month you have paid for, with no refund for that month.",
  ),
  ...(agreement.includesWebsite ? [paragraph(hostingParagraph)] : []),
];

const websiteBlocks: Block[] = [
  paragraph(
    "The price of a domain name is not included. It depends on the name you choose, and we will tell you the cost before we register anything.",
  ),
];

const sectionsFor = (
  sender: Pick<ProjectRequest, "name" | "company" | "email">,
  agreement: Agreement,
): { heading: string; blocks: Block[] }[] => [
  { heading: "Who this is between", blocks: partiesSection(sender) },
  {
    heading: "What we will do",
    blocks: [
      {
        kind: "list",
        items: agreement.scope.map(({ name, details }) => ({
          lead: `${name}:`,
          text: details,
        })),
      },
    ],
  },
  { heading: "One-time price", blocks: oneTimeBlocks(agreement) },
  ...(agreement.monthlyLines.length > 0
    ? [{ heading: "Monthly services", blocks: monthlyBlocks(agreement) }]
    : []),
  ...(agreement.includesWebsite
    ? [{ heading: "Domain name", blocks: websiteBlocks }]
    : []),
  {
    heading: "Changes to the work",
    blocks: [
      paragraph(
        "Anything not listed above is extra. We will quote it first and start only after you approve it in writing. Email counts as writing.",
      ),
    ],
  },
  {
    heading: "What we need from you",
    blocks: [
      paragraph(
        "You agree to give us the content, photos, account access and approvals we need on time, and you confirm you have the rights to everything you give us. Delays on your side may move the finish date.",
      ),
      paragraph(
        "Some work depends on other companies, such as Google. We cannot promise that they will approve an account or listing, or that you will reach a certain ranking, number of calls or amount of sales. Money spent on ads is paid by you to the ad company and is not part of our price.",
      ),
    ],
  },
  {
    heading: "What you own",
    blocks: [
      paragraph(
        "Once you have paid in full, you own the finished work we made specifically for you, as the Terms of Service describe. Google Business Profile, Google Ads and analytics accounts we set up for your business belong to you.",
      ),
    ],
  },
  {
    heading: "Ending this agreement",
    blocks: [
      paragraph(
        "Either of us may end the project with written notice. You pay for the work completed up to that date, and we hand over the work you have paid for in its current state.",
      ),
    ],
  },
  {
    heading: "Warranty, liability and governing law",
    blocks: [
      paragraph(
        "The warranty, limits of liability, confidentiality and governing law sections of the Terms of Service apply to this agreement. The laws of the State of Alabama govern it.",
      ),
    ],
  },
  {
    heading: "Signing electronically",
    blocks: [
      paragraph(
        "By typing your name and ticking the box, you agree to sign this agreement electronically, and your electronic signature has the same effect as one on paper. You confirm that you are at least 18 and allowed to sign for the business named above. You can keep a copy from your client portal, or ask us for one on paper at no charge.",
      ),
    ],
  },
];

// Needs an attorney's review before the agreement-signing flag goes on, and
// again after any change to what it says.
export const buildAgreementDocument = (
  sender: Pick<ProjectRequest, "name" | "company" | "email">,
  agreement: Agreement,
): AgreementDocument => ({
  title: "Services Agreement",
  sections: sectionsFor(sender, agreement).map(
    ({ heading, blocks }, index) => ({
      heading: `${index + 1}. ${heading}`,
      blocks,
    }),
  ),
});
