import { absoluteUrl } from "@/lib/absolute-url";
import { siteConfig } from "@/lib/site-config";

// schema.org markup that ties the site to the business's name, phone and
// area, which Google uses for its knowledge panel and local results.
export const businessSchema = (
  profileUrls: readonly string[] = siteConfig.profileUrls,
) => ({
  "@context": "https://schema.org",
  "@type": "ProfessionalService",
  "@id": absoluteUrl("/#business"),
  name: siteConfig.name,
  legalName: siteConfig.legalName,
  description: siteConfig.description,
  url: absoluteUrl("/"),
  // Google wants a logo of at least 112px; the 180px apple icon qualifies.
  logo: absoluteUrl("/apple-icon"),
  image: absoluteUrl("/opengraph-image"),
  email: siteConfig.email,
  telephone: siteConfig.phone.e164,
  address: {
    "@type": "PostalAddress",
    addressLocality: siteConfig.address.locality,
    addressRegion: siteConfig.address.region,
    addressCountry: siteConfig.address.country,
  },
  areaServed: siteConfig.areaServed,
  ...(profileUrls.length > 0 && { sameAs: [...profileUrls] }),
});
