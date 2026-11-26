import { describe, expect, it } from "vitest";
import { businessSchema } from "@/lib/seo/business-schema";

describe("businessSchema", () => {
  it("describes the studio as a professional service with its contact details and profiles", () => {
    expect(businessSchema()).toEqual({
      "@context": "https://schema.org",
      "@type": "ProfessionalService",
      "@id": "http://localhost:3000/#business",
      name: "Studio Artemis",
      legalName: "Studio Artemis LLC",
      description:
        "Custom websites, web apps and mobile platforms, connected to AI phone and chat assistants.",
      url: "http://localhost:3000/",
      logo: "http://localhost:3000/apple-icon",
      image: "http://localhost:3000/opengraph-image",
      email: "hello@studioartemis.io",
      telephone: "+12565811214",
      address: {
        "@type": "PostalAddress",
        addressLocality: "Jacksonville",
        addressRegion: "AL",
        addressCountry: "US",
      },
      areaServed: "US",
      sameAs: ["https://share.google/6gpOGyd7di0lJWIo0"],
    });
  });

  it("leaves out sameAs while there are no profiles to link", () => {
    expect(businessSchema([])).not.toHaveProperty("sameAs");
  });
});
