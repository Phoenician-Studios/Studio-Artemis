import type { ComponentProps, ReactNode } from "react";
import { Container } from "@/components/layout/container";
import type { BusinessServiceId } from "@/lib/content/services";
import { cn } from "@/lib/utils";

type SectionId =
  | BusinessServiceId
  | "top"
  | "services"
  | "ai"
  | "work"
  | "process"
  | "pricing"
  | "questions"
  | "also-available"
  | "calculator"
  | "website-details"
  | "monthly-costs"
  | "comparison"
  | "contact"
  | "demo";

/** `night` is always dark, whichever theme the page is in. */
export type SectionTone = "paper" | "card" | "night";

const toneClassName: Record<SectionTone, string> = {
  paper: "",
  card: "bg-card",
  night: "bg-background text-foreground",
};

type SectionProps = {
  id: SectionId;
  tone?: SectionTone;
  className?: string;
  containerClassName?: string;
  children: ReactNode;
};

export const headingIdFor = (sectionId: SectionId) => `${sectionId}-heading`;

/** A bordered page section, labelled by its `SectionHeading`. */
export const Section = ({
  id,
  tone = "paper",
  className,
  containerClassName,
  children,
}: SectionProps) => (
  <section
    id={id}
    aria-labelledby={headingIdFor(id)}
    data-theme={tone === "night" ? "dark" : undefined}
    className={cn(
      "border-t border-border py-14 sm:py-16 lg:py-18",
      toneClassName[tone],
      className,
    )}
  >
    <Container className={containerClassName}>{children}</Container>
  </section>
);

type SectionHeadingProps = Omit<ComponentProps<"h2">, "id"> & {
  sectionId: SectionId;
};

export const SectionHeading = ({
  sectionId,
  className,
  ...props
}: SectionHeadingProps) => (
  <h2
    id={headingIdFor(sectionId)}
    className={cn(
      "font-heading text-[36px] leading-[1.06] font-bold tracking-[-0.02em] text-balance sm:text-[44px] lg:text-[56px]",
      className,
    )}
    {...props}
  />
);
