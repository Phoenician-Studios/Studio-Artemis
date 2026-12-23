import { describe, expect, it } from "vitest";
import {
  defaultTheme,
  parseTheme,
  themeCookie,
  themeMaxAgeSeconds,
  themeStorageKey,
  themes,
} from "@/lib/theme/theme";

describe("theme", () => {
  it("offers Light then Dark, and starts light", () => {
    expect(themes).toEqual(["light", "dark"]);
    expect(defaultTheme).toBe("light");
  });

  it.each([
    ["light", "light"],
    ["dark", "dark"],
    ["blue", null],
    ["", null],
    [null, null],
    [undefined, null],
    [1, null],
  ])("parses %j as %j", (value, expected) => {
    expect(parseTheme(value)).toBe(expected);
  });

  it("builds a year-long, site-wide cookie, secure on https", () => {
    expect(themeCookie("light", false)).toBe(
      `${themeStorageKey}=light; Path=/; Max-Age=${themeMaxAgeSeconds}; SameSite=Lax`,
    );
    expect(themeCookie("dark", true)).toBe(
      `${themeStorageKey}=dark; Path=/; Max-Age=${themeMaxAgeSeconds}; SameSite=Lax; Secure`,
    );
    expect(themeMaxAgeSeconds).toBe(60 * 60 * 24 * 365);
  });
});
