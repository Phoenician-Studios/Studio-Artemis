import type { ComponentProps, ReactNode } from "react";
import { Container } from "@/components/layout/container";
import type { HomeSectionId } from "@/lib/routes";
import { cn } from "@/lib/utils";

type SectionId = HomeSectionId | "top" | "contact";

type SectionProps = {
  id: SectionId;
  className?: string;
  containerClassName?: string;
  children: ReactNode;
};

export const headingIdFor = (sectionId: SectionId) => `${sectionId}-heading`;

/** A bordered homepage section, labelled by its `SectionHeading`. */
export const Section = ({
  id,
  className,
  containerClassName,
  children,
}: SectionProps) => (
  <section
    id={id}
    aria-labelledby={headingIdFor(id)}
    className={cn("border-t border-border py-24", className)}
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
      "font-heading text-[44px] leading-[1.1] font-bold",
      className,
    )}
    {...props}
  />
);
