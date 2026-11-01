// @vitest-environment node
import { afterEach, describe, expect, it, vi } from "vitest";
import { getServerEnv, parseClientEnv } from "@/lib/env";

describe("parseClientEnv", () => {
  it("defaults the site URL to localhost", () => {
    expect(parseClientEnv({}).NEXT_PUBLIC_SITE_URL).toBe(
      "http://localhost:3000",
    );
  });

  it("accepts a configured site URL", () => {
    const env = parseClientEnv({
      NEXT_PUBLIC_SITE_URL: "https://studioartemis.io",
    });

    expect(env.NEXT_PUBLIC_SITE_URL).toBe("https://studioartemis.io");
  });

  it("rejects a site URL that is not a URL", () => {
    expect(() =>
      parseClientEnv({ NEXT_PUBLIC_SITE_URL: "not a url" }),
    ).toThrow();
  });
});

describe("getServerEnv", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("parses the server environment", () => {
    expect(getServerEnv().NODE_ENV).toBe("test");
  });

  it("refuses to run in the browser", () => {
    vi.stubGlobal("window", {});

    expect(() => getServerEnv()).toThrow(/server/);
  });
});
