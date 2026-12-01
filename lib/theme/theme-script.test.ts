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
  it("defaults to dark when nothing is saved", () => {
    runThemeScript();

    expect(html.dataset.theme).toBe("dark");
    expect(html.style.colorScheme).toBe("dark");
  });

  it("applies the cookie and brings localStorage in line with it", () => {
    document.cookie = `${themeStorageKey}=light; Path=/`;
    localStorage.setItem(themeStorageKey, "dark");

    runThemeScript();

    expect(html.dataset.theme).toBe("light");
    expect(html.style.colorScheme).toBe("light");
    expect(localStorage.getItem(themeStorageKey)).toBe("light");
  });

  it("falls back to localStorage and writes the cookie back", () => {
    localStorage.setItem(themeStorageKey, "light");

    runThemeScript();

    expect(html.dataset.theme).toBe("light");
    expect(document.cookie).toContain(`${themeStorageKey}=light`);
  });

  it("ignores tampered values", () => {
    document.cookie = `${themeStorageKey}=blue; Path=/`;
    localStorage.setItem(themeStorageKey, "<script>");

    runThemeScript();

    expect(html.dataset.theme).toBe("dark");
  });

  it("still applies the cookie when storage is blocked", () => {
    document.cookie = `${themeStorageKey}=light; Path=/`;
    vi.spyOn(Storage.prototype, "getItem").mockImplementation(() => {
      throw new Error("SecurityError");
    });

    expect(runThemeScript).not.toThrow();
    expect(html.dataset.theme).toBe("light");
  });
});
