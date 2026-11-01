import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { ImageResponse } from "next/og";
import { LogoMark } from "@/components/brand/logo-mark";
import { brandColors } from "@/lib/brand-colors";
import { heroContent } from "@/lib/content/hero";
import { shareImage } from "@/lib/seo/share-image";
import { siteConfig } from "@/lib/site-config";

export const alt = shareImage.alt;
export const size = { width: shareImage.width, height: shareImage.height };
export const contentType = "image/png";

// next/og reads woff but not woff2, and can't use next/font. Reading at module
// load keeps the image static, so it's rendered once at build time.
const spaceGroteskBold = await readFile(
  join(
    process.cwd(),
    "node_modules/@fontsource/space-grotesk/files/space-grotesk-latin-700-normal.woff",
  ),
);

const OpenGraphImage = () =>
  new ImageResponse(
    <div
      style={{
        width: "100%",
        height: "100%",
        display: "flex",
        flexDirection: "column",
        justifyContent: "space-between",
        padding: 80,
        background: brandColors.nightInk,
        borderBottom: `12px solid ${brandColors.arrowMint}`,
        fontFamily: "Space Grotesk",
      }}
    >
      <div style={{ display: "flex", alignItems: "center", gap: 20 }}>
        <LogoMark width={64} height={64} stroke={brandColors.arrowMint} />
        <span style={{ fontSize: 40, color: brandColors.moonSilver }}>
          {siteConfig.name}
        </span>
      </div>
      <div style={{ display: "flex", flexDirection: "column", gap: 28 }}>
        <span
          style={{
            fontSize: 88,
            lineHeight: 1.02,
            letterSpacing: "-0.02em",
            color: brandColors.moonSilver,
          }}
        >
          {heroContent.headline}
        </span>
        <span style={{ fontSize: 32, color: brandColors.mutedSilver }}>
          {heroContent.eyebrow}
        </span>
      </div>
    </div>,
    {
      ...size,
      fonts: [
        {
          name: "Space Grotesk",
          data: spaceGroteskBold,
          weight: 700,
        },
      ],
    },
  );

export default OpenGraphImage;
