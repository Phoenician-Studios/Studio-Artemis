import Link from "next/link";
import { cn } from "@/lib/utils";

export type FilterLink = {
  label: string;
  href: string;
  isCurrent: boolean;
};

type FilterLinksProps = {
  // Names the group for screen readers, like "Filter by status".
  label: string;
  links: readonly FilterLink[];
};

// Plain links, so a filtered list can be bookmarked and works without JS.
export const FilterLinks = ({ label, links }: FilterLinksProps) => (
  <nav aria-label={label} className="flex flex-wrap gap-2">
    {links.map(({ label: linkLabel, href, isCurrent }) => (
      <Link
        key={href}
        href={href}
        aria-current={isCurrent ? "page" : undefined}
        className={cn(
          "inline-flex h-9 items-center rounded-full border px-4 text-sm font-medium transition-colors",
          isCurrent
            ? "border-primary bg-primary text-primary-foreground"
            : "border-input text-muted-foreground hover:bg-secondary hover:text-foreground",
        )}
      >
        {linkLabel}
      </Link>
    ))}
  </nav>
);
