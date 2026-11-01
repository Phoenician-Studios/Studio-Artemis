import { ArrowRightIcon } from "@heroicons/react/24/outline";
import Link from "next/link";
import { useId, type ReactNode } from "react";
import type { NavLink } from "@/lib/site-config";
import { cn } from "@/lib/utils";

type PortalSectionProps = {
  title: string;
  // The page that shows everything this section previews.
  link?: NavLink;
  className?: string;
  children: ReactNode;
};

export const PortalSection = ({
  title,
  link,
  className,
  children,
}: PortalSectionProps) => {
  const headingId = useId();

  return (
    <section
      aria-labelledby={headingId}
      // min-w-0 lets long titles truncate instead of widening a grid column.
      className={cn("flex min-w-0 flex-col gap-4", className)}
    >
      <div className="flex items-baseline justify-between gap-4">
        <h2 id={headingId} className="font-heading text-xl font-bold">
          {title}
        </h2>
        {link && (
          <Link
            href={link.href}
            className="inline-flex items-center gap-1 text-[15px] text-primary hover:text-primary-hover"
          >
            {link.label}
            <ArrowRightIcon aria-hidden className="size-4" />
          </Link>
        )}
      </div>
      {children}
    </section>
  );
};
