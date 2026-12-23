import { Container } from "@/components/layout/container";
import { industries } from "@/lib/content/industries";

export const IndustryStrip = () => (
  <div className="border-t border-border bg-card py-7">
    <Container>
      <ul
        aria-label="Who we work with"
        className="grid grid-cols-1 gap-x-7 gap-y-4 min-[26rem]:grid-cols-2 lg:flex lg:justify-between"
      >
        {industries.map(({ name, icon: Icon }) => (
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
