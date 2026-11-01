import { describe, expect, it } from "vitest";
import sitemap from "@/app/sitemap";

describe("sitemap", () => {
  it("lists every public page as an absolute URL", () => {
    expect(sitemap().map(({ url }) => url)).toEqual([
      "http://localhost:3000/",
      "http://localhost:3000/start-project",
      "http://localhost:3000/privacy",
      "http://localhost:3000/terms",
    ]);
  });

  it("leaves out signed-in areas", () => {
    const urls = sitemap().map(({ url }) => url);

    expect(urls.some((url) => /\/(portal|admin|api)/.test(url))).toBe(false);
  });
});
