import type { BrandDetail } from "@/components/brand/wordmark";
import { brandColors } from "@/lib/brand-colors";

type BrandTileProps = {
  size: number;
  /** "compact" is for icons that are shown as small as 16px. */
  detail: BrandDetail;
};

// The compact paths sit on a 16 by 16 grid (4 units a cell) with a heavier
// arrow, so their edges stay sharp in a 16px browser tab.
const tilePaths: Record<BrandDetail, { letter: string; arrow: string }> = {
  full: {
    letter:
      "M27.2 12.2H36.9L43.3 31.6H34.4L32 24.5 29.6 31.6H20.7ZM17.7 40.8H26.6L23.6 50H14.7ZM46.3 40.8H37.4L40.4 50H49.4Z",
    arrow:
      "M16 34.4H49.3L46.9 30.8 56.9 36.2 46.9 41.6 49.3 38.1H16L13.1 40.8H8.9L11.2 36.2 8.9 31.6H13.1Z",
  },
  compact: {
    letter:
      "M24 8H40L48 32H36.5L32 19L27.5 32H16ZM12 44H24L20 56H8ZM52 44H40L44 56H56Z",
    arrow: "M4 30H10L14 36H48V29L61 38L48 47V40H14L10 46H4L8 38Z",
  },
};

// The A and its arrow on Night Ink, for app icons rendered by next/og.
export const BrandTile = ({ size, detail }: BrandTileProps) => (
  <svg width={size} height={size} viewBox="0 0 64 64">
    <rect width="64" height="64" rx="14" fill={brandColors.nightInk} />
    <path fill={brandColors.moonSilver} d={tilePaths[detail].letter} />
    <path fill={brandColors.arrowMint} d={tilePaths[detail].arrow} />
  </svg>
);
