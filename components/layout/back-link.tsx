import { ArrowLeftIcon } from "@heroicons/react/24/outline";
import Link from "next/link";
import type { NavLink } from "@/lib/site-config";

/** "← All requests" style link back to a detail page's parent list. */
export const BackLink = ({ href, label }: NavLink) => (
  <Link
    href={href}
    className="group inline-flex w-fit items-center gap-2 text-[15px] text-muted-foreground transition-colors hover:text-foreground"
  >
    <ArrowLeftIcon
      aria-hidden
      className="size-4 transition-transform group-hover:-translate-x-0.5 motion-reduce:transition-none"
    />
    {label}
  </Link>
);
