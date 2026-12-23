import { afterEach, describe, expect, it, vi } from "vitest";
import { themeStorageKey } from "@/lib/theme/theme";
import { themeScript } from "@/lib/theme/theme-script";

const html = document.documentElement;

// Runs the inline script the way the browser does: as plain source.
const runThemeScript = () => new Function(themeScript)();

afterEach(() => {
  vi.restoreAllMocks();
  document.cookie = `${themeStorageKey}=; Path=/; Max-Age=0`;
  localStorage.clear();
  html.removeAttribute("data-theme");
  html.style.colorScheme = "";
});

describe("themeScript", () => {
  it("defaults to light when nothing is saved", () => {
    runThemeScript();

    expect(html.dataset.theme).toBe("light");
    expect(html.style.colorScheme).toBe("light");
  });

  it("applies the cookie and brings localStorage in line with it", () => {
    document.cookie = `${themeStorageKey}=dark; Path=/`;
    localStorage.setItem(themeStorageKey, "light");

    runThemeScript();

    expect(html.dataset.theme).toBe("dark");
    expect(html.style.colorScheme).toBe("dark");
    expect(localStorage.getItem(themeStorageKey)).toBe("dark");
  });

  it("falls back to localStorage and writes the cookie back", () => {
    localStorage.setItem(themeStorageKey, "dark");

    runThemeScript();

    expect(html.dataset.theme).toBe("dark");
    expect(document.cookie).toContain(`${themeStorageKey}=dark`);
  });

  it("ignores tampered values", () => {
    document.cookie = `${themeStorageKey}=blue; Path=/`;
    localStorage.setItem(themeStorageKey, "<script>");

    runThemeScript();

    expect(html.dataset.theme).toBe("light");
  });

  it("still applies the cookie when storage is blocked", () => {
    document.cookie = `${themeStorageKey}=dark; Path=/`;
    vi.spyOn(Storage.prototype, "getItem").mockImplementation(() => {
      throw new Error("SecurityError");
    });

    expect(runThemeScript).not.toThrow();
    expect(html.dataset.theme).toBe("dark");
  });
});
