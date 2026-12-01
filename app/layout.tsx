import type { Metadata } from "next";
import { Inter, Space_Grotesk } from "next/font/google";
import { JsonLd } from "@/components/seo/json-ld";
import { ThemeScript } from "@/components/theme/theme-script";
import { clientEnv } from "@/lib/env";
import { businessSchema } from "@/lib/seo/business-schema";
import { sharedOpenGraph } from "@/lib/seo/page-metadata";
import { siteConfig } from "@/lib/site-config";
import { defaultTheme } from "@/lib/theme/theme";
import "./globals.css";

const inter = Inter({
  variable: "--font-inter",
  subsets: ["latin"],
});

const spaceGrotesk = Space_Grotesk({
  variable: "--font-space-grotesk",
  subsets: ["latin"],
  weight: ["400", "500", "700"],
});

export const metadata: Metadata = {
  metadataBase: new URL(clientEnv.NEXT_PUBLIC_SITE_URL),
  title: {
    default: siteConfig.name,
    template: `%s | ${siteConfig.name}`,
  },
  description: siteConfig.description,
  openGraph: {
    ...sharedOpenGraph,
    title: siteConfig.name,
    description: siteConfig.description,
  },
  twitter: { card: "summary_large_image" },
  verification: { google: clientEnv.NEXT_PUBLIC_GOOGLE_SITE_VERIFICATION },
};

// Rendered with the default theme so pages stay prerendered. The script in
// <head> swaps in the visitor's saved theme before paint, so <html>'s own
// attributes may differ from this markup when React hydrates.
const RootLayout = ({ children }: LayoutProps<"/">) => (
  <html
    lang="en"
    className={`${inter.variable} ${spaceGrotesk.variable}`}
    data-theme={defaultTheme}
    style={{ colorScheme: defaultTheme }}
    suppressHydrationWarning
  >
    <head>
      <ThemeScript />
    </head>
    <body className="flex min-h-dvh flex-col">
      <JsonLd data={businessSchema()} />
      {children}
    </body>
  </html>
);

export default RootLayout;
