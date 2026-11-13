import { expect, test } from "@playwright/test";
import { newAccount, signUp } from "./support/accounts";

test("robots.txt keeps crawlers out of private areas", async ({ request }) => {
  const robots = await (await request.get("/robots.txt")).text();

  expect(robots).toContain("Disallow: /portal");
  expect(robots).toContain("Disallow: /admin");
  expect(robots).toContain("Disallow: /api");
  expect(robots).toMatch(/Sitemap: .+\/sitemap\.xml/);
});

test("the sitemap lists the public pages", async ({ request }) => {
  const sitemap = await (await request.get("/sitemap.xml")).text();

  for (const path of ["/start-project", "/privacy", "/terms"]) {
    expect(sitemap).toContain(`${path}</loc>`);
  }
  expect(sitemap).not.toContain("/portal");
  expect(sitemap).not.toContain("/pricing");
});

test("the retired pricing page redirects to services", async ({ page }) => {
  await page.goto("/pricing");

  await expect(page).toHaveURL(/\/services$/);
});

for (const path of ["/opengraph-image", "/icon", "/apple-icon"]) {
  test(`${path} is a generated PNG`, async ({ request }) => {
    const response = await request.get(path);

    expect(response.ok()).toBe(true);
    expect(response.headers()["content-type"]).toBe("image/png");
  });
}

test("/favicon.ico is served for crawlers that look for it", async ({
  request,
}) => {
  const response = await request.get("/favicon.ico");

  expect(response.ok()).toBe(true);
  // Next.js serves image/x-icon, Cloudflare's asset server the IANA type.
  expect(response.headers()["content-type"]).toMatch(
    /^image\/(x-icon|vnd\.microsoft\.icon)$/,
  );
});

test("the homepage links a favicon Google Search accepts", async ({ page }) => {
  await page.goto("/");

  await expect(
    page.locator('link[rel="icon"][type="image/png"]'),
  ).toHaveAttribute("sizes", "96x96");
});

for (const path of ["/", "/privacy", "/start-project"]) {
  test(`${path} has a canonical URL and a share image`, async ({ page }) => {
    await page.goto(path);

    await expect(page.locator('link[rel="canonical"]')).toHaveAttribute(
      "href",
      new RegExp(`${path === "/" ? "" : path}$`),
    );
    await expect(page.locator('meta[property="og:image"]')).toHaveAttribute(
      "content",
      /\/opengraph-image/,
    );
    await expect(page.locator('meta[property="og:site_name"]')).toHaveAttribute(
      "content",
      "Studio Artemis",
    );
  });
}

test("portal pages ask not to be indexed", async ({ page }) => {
  await signUp(page, newAccount());
  await expect(page).toHaveURL("/portal");

  await expect(page.locator('meta[name="robots"]')).toHaveAttribute(
    "content",
    "noindex, nofollow",
  );
});
