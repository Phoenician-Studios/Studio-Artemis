import { formatDateTime } from "@/lib/format/date";
import { siteConfig } from "@/lib/site-config";
import type { AgreementDocument, AgreementSignature } from "@/lib/types/models";

type Block = AgreementDocument["sections"][number]["blocks"][number];

const blockText = (block: Block) =>
  block.kind === "paragraph"
    ? block.text
    : block.items
        .map(({ lead, text }) => `- ${lead ? `${lead} ` : ""}${text}`)
        .join("\n");

export const signedByText = ({ name, email, signedAt }: AgreementSignature) =>
  `Signed electronically by ${name} (${email}) on ${formatDateTime(signedAt)}.`;

/** The signed copy both sides keep, as plain text for email and download. */
export const signedAgreementText = (signature: AgreementSignature): string =>
  [
    `${siteConfig.legalName}\n${signature.document.title}`,
    ...signature.document.sections.map(({ heading, blocks }) =>
      [heading, ...blocks.map(blockText)].join("\n\n"),
    ),
    signedByText(signature),
  ].join("\n\n\n") + "\n";
