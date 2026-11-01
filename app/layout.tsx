import type { Metadata } from "next";
import { Inter, Space_Grotesk } from "next/font/google";
import { clientEnv } from "@/lib/env";
import { sharedOpenGraph } from "@/lib/seo/page-metadata";
import { siteConfig } from "@/lib/site-config";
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
};

const RootLayout = ({ children }: LayoutProps<"/">) => (
  <html lang="en" className={`${inter.variable} ${spaceGrotesk.variable}`}>
    <body className="flex min-h-dvh flex-col">{children}</body>
  </html>
);

export default RootLayout;
