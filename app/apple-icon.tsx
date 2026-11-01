import { ImageResponse } from "next/og";
import { BrandTile } from "@/components/brand/brand-tile";

export const size = { width: 180, height: 180 };
export const contentType = "image/png";

const AppleIcon = () =>
  new ImageResponse(<BrandTile size={size.width} />, { ...size });

export default AppleIcon;
