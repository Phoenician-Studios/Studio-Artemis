type CrescentArtProps = {
  className?: string;
};

/** The logo's crescent on two orbits. Decorative. */
export const CrescentArt = ({ className }: CrescentArtProps) => (
  <svg
    aria-hidden="true"
    viewBox="0 0 900 900"
    fill="none"
    className={className}
  >
    <g strokeWidth={2} className="stroke-input">
      <circle cx="450" cy="450" r="430" />
      <circle cx="450" cy="450" r="320" />
    </g>
    <path
      d="M 620 110 A 360 360 0 1 0 800 640 A 290 290 0 0 1 620 110 Z"
      strokeWidth={4}
      className="stroke-primary"
    />
  </svg>
);
