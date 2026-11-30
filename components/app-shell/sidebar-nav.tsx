"use client";

import Link from "next/link";
import { useId, type CSSProperties } from "react";
import { useCloseSidebar } from "@/components/app-shell/use-app-sidebar";
import type { AppNavLink } from "@/lib/site-config";
import { cn } from "@/lib/utils";

const isUnder = (pathname: string, path: string) =>
  pathname.startsWith(`${path}/`);

const isCurrentLink = (
  pathname: string,
  { href, exact, currentUnder }: AppNavLink,
) =>
  pathname === href ||
  (!exact && isUnder(pathname, href)) ||
  (currentUnder !== undefined && isUnder(pathname, currentUnder));

// The links fade in one after another as the mobile sidebar slides open,
// and all leave together so closing feels quick.
const staggerDelay = (index: number) => {
  const style: CSSProperties & Record<"--stagger-index", number> = {
    "--stagger-index": index,
  };
  return style;
};

const linkClassName = (isCurrent: boolean) =>
  cn(
    "group/link relative flex h-11 items-center gap-3 rounded-xl px-3 text-[15px] font-medium transition-colors outline-none focus-visible:ring-3 focus-visible:ring-ring/50",
    "before:absolute before:inset-y-2.5 before:left-0 before:w-[3px] before:rounded-full before:bg-primary before:transition-opacity",
    isCurrent
      ? "bg-secondary text-foreground before:opacity-100"
      : "text-muted-foreground before:opacity-0 hover:bg-secondary/60 hover:text-foreground",
  );

// Items waiting on the user under a link, like payments due. Zero hides it.
export type NavCounts = Readonly<Partial<Record<string, number>>>;

// The bare space keeps the link's accessible name "Payments (1 due)".
const CountBadge = ({ count }: { count: number }) => (
  <>
    {" "}
    <span
      aria-hidden
      className="ml-auto inline-flex h-6 min-w-6 items-center justify-center rounded-full bg-primary px-2 text-xs font-semibold text-primary-foreground tabular-nums"
    >
      {count}
    </span>
    <span className="sr-only">({count} due)</span>
  </>
);

type SidebarNavProps = {
  /** Names the nav for assistive tech and shows above the links. */
  label: string;
  links: readonly AppNavLink[];
  /** Unknown while prerendering, so no link is marked current. */
  pathname?: string;
  /** Keyed by link href. */
  counts?: NavCounts;
};

export const SidebarNav = ({
  label,
  links,
  pathname,
  counts = {},
}: SidebarNavProps) => {
  const headingId = useId();
  const closeSidebar = useCloseSidebar();
  return (
    <nav aria-labelledby={headingId} className="flex flex-col gap-2">
      <p
        id={headingId}
        className="px-3 text-xs font-medium tracking-[0.16em] text-subtle-foreground uppercase"
      >
        {label}
      </p>
      <ul className="flex flex-col gap-1">
        {links.map((link, index) => {
          const isCurrent =
            pathname !== undefined && isCurrentLink(pathname, link);
          const Icon = link.icon;
          const count = counts[link.href] ?? 0;
          return (
            <li
              key={link.href}
              style={staggerDelay(index)}
              className="transition-[opacity,translate] duration-300 ease-out motion-reduce:transition-none max-lg:group-data-[state=closed]/sidebar:-translate-x-3 max-lg:group-data-[state=closed]/sidebar:opacity-0 max-lg:group-data-[state=open]/sidebar:delay-[calc(var(--stagger-index)*50ms+100ms)]"
            >
              <Link
                href={link.href}
                aria-current={isCurrent ? "page" : undefined}
                onClick={closeSidebar}
                className={linkClassName(isCurrent)}
              >
                <Icon
                  aria-hidden
                  className={cn(
                    "size-5 shrink-0 transition-colors",
                    isCurrent
                      ? "text-primary"
                      : "text-subtle-foreground group-hover/link:text-foreground",
                  )}
                />
                {link.label}
                {count > 0 && <CountBadge count={count} />}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
};
