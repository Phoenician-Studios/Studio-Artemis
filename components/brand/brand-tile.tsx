import { LogoMark } from "@/components/brand/logo-mark";
import { brandColors } from "@/lib/brand-colors";

const cornerRadiusRatio = 0.22;
const markScale = 0.72;

type BrandTileProps = {
  size: number;
};

// The logo mark on Night Ink, for app icons rendered by next/og. Styles are
// inline because next/og doesn't run Tailwind.
export const BrandTile = ({ size }: BrandTileProps) => {
  const markSize = size * markScale;
  return (
    <div
      style={{
        width: "100%",
        height: "100%",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        background: brandColors.nightInk,
        borderRadius: size * cornerRadiusRatio,
      }}
    >
      <LogoMark
        width={markSize}
        height={markSize}
        stroke={brandColors.arrowMint}
      />
    </div>
  );
};
