import type { SVGProps } from "react";

type LogoMarkProps = Omit<SVGProps<SVGSVGElement>, "children"> & {
  /** Accessible name. Omit when the mark sits next to visible brand text. */
  title?: string;
};

export const LogoMark = ({ title, ...props }: LogoMarkProps) => (
  <svg
    viewBox="0 0 40 40"
    fill="none"
    stroke="currentColor"
    strokeWidth={2.5}
    strokeLinecap="round"
    role={title ? "img" : undefined}
    aria-hidden={title ? undefined : true}
    aria-label={title}
    {...props}
  >
    <path d="M28 6a16 16 0 1 0 6 22A13 13 0 0 1 28 6z" />
    <path d="M8 32L30 10" />
    <path d="M22 10h8v8" />
  </svg>
);
