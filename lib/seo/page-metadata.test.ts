import { describe, expect, it } from "vitest";
import {
  privatePageMetadata,
  publicPageMetadata,
} from "@/lib/seo/page-metadata";
import { shareImage } from "@/lib/seo/share-image";

describe("publicPageMetadata", () => {
  it("sets the canonical path and matching Open Graph fields", () => {
    expect(
      publicPageMetadata({
        title: "Privacy Policy",
        description: "How we handle your data.",
        path: "/privacy",
      }),
    ).toEqual({
      title: "Privacy Policy",
      description: "How we handle your data.",
      alternates: { canonical: "/privacy" },
      openGraph: {
        type: "website",
        siteName: "Studio Artemis",
        locale: "en_US",
        images: [shareImage],
        title: "Privacy Policy",
        description: "How we handle your data.",
        url: "/privacy",
      },
    });
  });
});

describe("privatePageMetadata", () => {
  it("keeps the page out of search results", () => {
    expect(privatePageMetadata("Billing")).toEqual({
      title: "Billing",
      robots: { index: false, follow: false },
    });
  });
});
