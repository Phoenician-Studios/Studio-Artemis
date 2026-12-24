import type { SVGProps } from "react";

type LogoMarkProps = Omit<SVGProps<SVGSVGElement>, "children"> & {
  /** Accessible name. Omit when the mark sits next to visible brand text. */
  title?: string;
};

// The A of the wordmark with its arrow, for spots too tight for the name.
export const LogoMark = ({ title, ...props }: LogoMarkProps) => (
  <svg
    viewBox="0 0 67 54"
    fill="currentColor"
    role={title ? "img" : undefined}
    aria-hidden={title ? undefined : true}
    aria-label={title}
    {...props}
  >
    <path d="M25.4 1.5H38.2L46.7 27.2H34.9L31.8 17.7 28.6 27.2H16.9ZM12.8 39.3H24.6L20.6 51.5H8.8ZM50.7 39.3H38.9L42.9 51.5H54.7Z" />
    <path d="M10.5 31.1H54.7L51.6 26.3 64.7 33.3 51.6 40.3 54.7 35.5H10.5L6.8 39H1.1L4.3 33.3 1.1 27.5H6.8Z" />
  </svg>
);
