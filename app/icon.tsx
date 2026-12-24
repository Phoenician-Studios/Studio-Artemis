import { ImageResponse } from "next/og";
import { BrandTile } from "@/components/brand/brand-tile";

export const size = { width: 96, height: 96 };
export const contentType = "image/png";

const Icon = () =>
  new ImageResponse(<BrandTile size={size.width} detail="compact" />, {
    ...size,
  });

export default Icon;
