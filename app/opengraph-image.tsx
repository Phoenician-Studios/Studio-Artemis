import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { ImageResponse } from "next/og";
import { Wordmark } from "@/components/brand/wordmark";
import { brandColors } from "@/lib/brand-colors";
import { heroContent } from "@/lib/content/hero";
import { shareImage } from "@/lib/seo/share-image";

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
      <Wordmark
        detail="full"
        width={224}
        height={96}
        colors={{
          ink: brandColors.moonSilver,
          accent: brandColors.arrowMint,
          moonShadow: brandColors.moonShadow,
        }}
      />
      <div style={{ display: "flex", flexDirection: "column", gap: 28 }}>
        <span
          style={{
            // Breaks the headline evenly, so no word is left alone on a line.
            maxWidth: 900,
            fontSize: 80,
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
