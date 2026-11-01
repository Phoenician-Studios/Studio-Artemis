import type { LegalContentBlock } from "@/lib/content/legal/types";
import { siteConfig } from "@/lib/site-config";
import { cn } from "@/lib/utils";

type LegalBlockProps = {
  block: LegalContentBlock;
};

// Matches the browser default paragraph and list spacing the design relies on.
const blockSpacing = "my-[1em]";

const mailtoHref = `mailto:${siteConfig.email}`;

const LegalContact = () => (
  <p className={blockSpacing}>
    {siteConfig.legalName} · {siteConfig.location} ·{" "}
    <a
      href={mailtoHref}
      className="text-primary underline transition-colors hover:text-primary-hover"
    >
      {siteConfig.email}
    </a>
  </p>
);

export const LegalBlock = ({ block }: LegalBlockProps) => {
  switch (block.kind) {
    case "paragraph":
      return <p className={blockSpacing}>{block.text}</p>;
    case "list":
      return (
        <ul
          className={cn(
            blockSpacing,
            "flex list-disc flex-col gap-1.5 pl-[22px]",
          )}
        >
          {block.items.map((item) => (
            <li key={item.lead ?? item.text}>
              {item.lead && (
                <>
                  <strong>{item.lead}</strong>{" "}
                </>
              )}
              {item.text}
            </li>
          ))}
        </ul>
      );
    case "contact":
      return <LegalContact />;
  }
};

type LegalBlocksProps = {
  blocks: readonly LegalContentBlock[];
};

export const LegalBlocks = ({ blocks }: LegalBlocksProps) =>
  // Content is static, so block order never changes between renders.
  blocks.map((block, index) => <LegalBlock key={index} block={block} />);
