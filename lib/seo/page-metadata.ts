import type { Metadata } from "next";
import { shareImage } from "@/lib/seo/share-image";
import { siteConfig } from "@/lib/site-config";

type PublicPage = {
  title: string;
  description: string;
  path: string;
};

// Child segments replace a parent's `openGraph` wholesale, including the
// root's file-based image, so every page repeats the shared fields.
export const sharedOpenGraph = {
  type: "website",
  siteName: siteConfig.name,
  locale: "en_US",
  images: [shareImage],
} satisfies Metadata["openGraph"];

export const publicPageMetadata = ({ title, description, path }: PublicPage) =>
  ({
    title,
    description,
    alternates: { canonical: path },
    openGraph: { ...sharedOpenGraph, title, description, url: path },
  }) satisfies Metadata;

export const privatePageMetadata = (title: string) =>
  ({
    title,
    robots: { index: false, follow: false },
  }) satisfies Metadata;
