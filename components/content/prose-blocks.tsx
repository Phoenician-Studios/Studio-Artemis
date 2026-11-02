import { PhoneLink } from "@/components/layout/phone-link";
import type { ProseBlock } from "@/lib/content/prose";
import { siteConfig } from "@/lib/site-config";
import { cn } from "@/lib/utils";

type ProseBlockViewProps = {
  block: ProseBlock;
};

// Matches the browser default paragraph and list spacing the design relies on.
const blockSpacing = "my-[1em]";

const mailtoHref = `mailto:${siteConfig.email}`;

const contactLinkClassName =
  "text-primary underline transition-colors hover:text-primary-hover";

const StudioContact = () => (
  <p className={blockSpacing}>
    {siteConfig.legalName} · {siteConfig.location} ·{" "}
    <PhoneLink className={contactLinkClassName} /> ·{" "}
    <a href={mailtoHref} className={contactLinkClassName}>
      {siteConfig.email}
    </a>
  </p>
);

const ProseBlockView = ({ block }: ProseBlockViewProps) => {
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
      return <StudioContact />;
  }
};

type ProseBlocksProps = {
  blocks: readonly ProseBlock[];
};

export const ProseBlocks = ({ blocks }: ProseBlocksProps) =>
  // Content is static, so block order never changes between renders.
  blocks.map((block, index) => <ProseBlockView key={index} block={block} />);
