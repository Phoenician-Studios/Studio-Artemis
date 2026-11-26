import { describe, expect, it } from "vitest";
import { businessSchema } from "@/lib/seo/business-schema";

describe("businessSchema", () => {
  it("describes the studio as a professional service with its contact details", () => {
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
    });
  });

  it("links the listed business profiles once there are any", () => {
    const schema = businessSchema(["https://maps.app.goo.gl/example"]);

    expect(schema.sameAs).toEqual(["https://maps.app.goo.gl/example"]);
  });
});
