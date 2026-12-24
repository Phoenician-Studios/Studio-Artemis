import { Container } from "@/components/layout/container";
import { industries, type Industry } from "@/lib/content/industries";

type IndustryStripProps = {
  label?: string;
  items?: readonly Industry[];
};

export const IndustryStrip = ({
  label = "Who we work with",
  items = industries,
}: IndustryStripProps) => (
  <div className="border-t border-border bg-card py-7">
    <Container>
      <ul
        aria-label={label}
        className="grid grid-cols-1 gap-x-7 gap-y-4 min-[26rem]:grid-cols-2 lg:flex lg:justify-between"
      >
        {items.map(({ name, icon: Icon }) => (
          <li
            key={name}
            className="flex items-center gap-2.5 text-base font-medium"
          >
            <Icon
              aria-hidden="true"
              className="size-[22px] shrink-0 text-primary"
            />
            {name}
          </li>
        ))}
      </ul>
    </Container>
  </div>
);
