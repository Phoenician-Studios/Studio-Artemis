import { ImageResponse } from "next/og";
import { BrandTile } from "@/components/brand/brand-tile";

export const size = { width: 32, height: 32 };
export const contentType = "image/png";

const Icon = () =>
  new ImageResponse(<BrandTile size={size.width} />, { ...size });

export default Icon;
