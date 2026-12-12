import Link from "next/link";
import { cn } from "@/lib/utils";

export type TabLink = {
  label: string;
  href: string;
  current: boolean;
};

type TabLinksProps = {
  // Names the tabs for screen readers, like "Request type".
  label: string;
  items: readonly TabLink[];
};

// Plain links rather than ARIA tabs: each tab is its own server-rendered URL,
// so it can be bookmarked, shared and opened without JS.
export const TabLinks = ({ label, items }: TabLinksProps) => (
  <nav aria-label={label}>
    <ul className="flex gap-6 overflow-x-auto border-b border-border">
      {items.map(({ label: tabLabel, href, current }) => (
        <li key={href} className="shrink-0">
          <Link
            href={href}
            aria-current={current ? "page" : undefined}
            className={cn(
              "-mb-px inline-flex h-11 items-center rounded-t-md border-b-2 px-1 text-[15px] font-medium whitespace-nowrap transition-colors outline-none focus-visible:ring-3 focus-visible:ring-ring/50",
              current
                ? "border-primary text-foreground"
                : "border-transparent text-muted-foreground hover:border-input hover:text-foreground",
            )}
          >
            {tabLabel}
          </Link>
        </li>
      ))}
    </ul>
  </nav>
);
