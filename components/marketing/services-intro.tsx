import { ArrowDownIcon } from "@heroicons/react/24/outline";
import { Container } from "@/components/layout/container";
import { servicesPage } from "@/lib/content/marketing-pages";
import { services } from "@/lib/content/services";

/** Opens the services page, with a link down to each service. */
export const ServicesIntro = () => (
  <Container className="grid items-center gap-10 py-12 lg:grid-cols-2 lg:gap-22 lg:py-22">
    <div className="flex flex-col gap-5.5">
      <h1 className="font-heading text-[clamp(42px,8vw,72px)] leading-[1.04] font-bold tracking-[-0.02em] text-balance">
        {servicesPage.heading}
      </h1>
      <p className="text-lg text-muted-foreground sm:text-xl">
        For each one you will find what it is, why it matters to a business like
        yours, exactly what we do, what we need from you and what you have at
        the end.
      </p>
      <p className="text-lg text-muted-foreground sm:text-xl">
        You do not need all six. If a part would not pay off for you, we will
        say so.
      </p>
    </div>
    <nav aria-label="On this page">
      <ul className="border-b border-border">
        {services.map(({ id, title, icon: Icon }) => (
          <li key={id}>
            <a
              href={`#${id}`}
              className="flex min-h-17 items-center gap-3.5 border-t border-border font-heading text-[21px] font-bold hover:text-primary"
            >
              <Icon
                aria-hidden="true"
                className="size-6 shrink-0 text-primary"
              />
              <span className="flex-1">{title}</span>
              <ArrowDownIcon
                aria-hidden="true"
                className="size-[18px] shrink-0 stroke-2 text-primary"
              />
            </a>
          </li>
        ))}
      </ul>
    </nav>
  </Container>
);
