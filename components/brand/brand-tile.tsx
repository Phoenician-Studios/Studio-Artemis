import { LogoMark } from "@/components/brand/logo-mark";
import { brandColors } from "@/lib/brand-colors";

type BrandTileProps = {
  size: number;
};

// The logo mark on Night Ink, for app icons rendered by next/og. Styles are
// inline because next/og doesn't run Tailwind.
export const BrandTile = ({ size }: BrandTileProps) => (
  <div
    style={{
      width: "100%",
      height: "100%",
      display: "flex",
      alignItems: "center",
      justifyContent: "center",
      background: brandColors.nightInk,
      borderRadius: size * 0.22,
    }}
  >
    <LogoMark
      width={size * 0.72}
      height={size * 0.72}
      stroke={brandColors.arrowMint}
    />
  </div>
);
