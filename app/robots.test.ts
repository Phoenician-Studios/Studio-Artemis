import { describe, expect, it } from "vitest";
import robots from "@/app/robots";

describe("robots", () => {
  it("allows the site but not the portal, admin, private demo links or API", () => {
    expect(robots()).toEqual({
      rules: {
        userAgent: "*",
        allow: "/",
        disallow: ["/portal", "/admin", "/demo", "/api"],
      },
      sitemap: "http://localhost:3000/sitemap.xml",
    });
  });
});
