// @vitest-environment node
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

const css = readFileSync(join(import.meta.dirname, "globals.css"), "utf8");

type Rgb = readonly [number, number, number];

// A token's declarations, by theme. Light mode only re-points some tokens, so
// a lookup there falls back to the :root (dark) declarations.
type Theme = "dark" | "light";

const ruleBody = (selector: string) => {
  const start = css.indexOf(`${selector} {`);
  if (start === -1) throw new Error(`${selector} has no rule`);
  const end = css.indexOf("\n}", start);
  return css.slice(start, end);
};

const ruleBodies: Record<Theme, readonly string[]> = {
  dark: [ruleBody(":root")],
  light: [ruleBody('[data-theme="light"]'), ruleBody(":root")],
};

const declaration = (name: string, theme: Theme) => {
  for (const body of ruleBodies[theme]) {
    const match = new RegExp(`--${name}:\\s*([^;]+);`).exec(body);
    if (match?.[1]) return match[1].trim();
  }
  throw new Error(`--${name} is not declared for ${theme}`);
};

const hexToken = (name: string, theme: Theme): Rgb => {
  const hex = declaration(name, theme);
  if (!/^#[0-9a-f]{6}$/i.test(hex)) throw new Error(`--${name} is not a hex`);
  const channel = (start: number) =>
    Number.parseInt(hex.slice(start, start + 2), 16);
  return [channel(1), channel(3), channel(5)];
};

// Resolves a hex token, an alias (`var(--a)`), or
// `color-mix(in srgb, var(--a) N%, var(--b))`, the only form the derived
// tokens use.
const colorToken = (name: string, theme: Theme): Rgb => {
  const value = declaration(name, theme);
  if (value.startsWith("#")) return hexToken(name, theme);
  const alias = /^var\(--([\w-]+)\)$/.exec(value)?.[1];
  if (alias) return colorToken(alias, theme);
  const match =
    /^color-mix\(\s*in srgb,\s*var\(--([\w-]+)\)\s+(\d+)%,\s*var\(--([\w-]+)\)\s*\)$/.exec(
      value,
    );
  if (!match?.[1] || !match[2] || !match[3]) {
    throw new Error(`--${name} is not an srgb color-mix of two tokens`);
  }
  const share = Number(match[2]) / 100;
  const [r1, g1, b1] = hexToken(match[1], theme);
  const [r2, g2, b2] = hexToken(match[3], theme);
  const blend = (a: number, b: number) => a * share + b * (1 - share);
  return [blend(r1, r2), blend(g1, g2), blend(b1, b2)];
};

const linearChannel = (channel: number) => {
  const value = channel / 255;
  return value <= 0.03928 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4;
};

const relativeLuminance = ([red, green, blue]: Rgb) =>
  0.2126 * linearChannel(red) +
  0.7152 * linearChannel(green) +
  0.0722 * linearChannel(blue);

const contrastRatio = (first: Rgb, second: Rgb) => {
  const a = relativeLuminance(first);
  const b = relativeLuminance(second);
  return (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);
};

// The surfaces a form control sits on, per theme.
const controlSurfaces = [
  ["dark", "night-ink"],
  ["dark", "surface"],
  ["dark", "surface-raised"],
  ["light", "paper"],
  ["light", "paper-card"],
  ["light", "paper-raised"],
] as const;

// WCAG 1.4.11: the edge that identifies a form control needs 3:1 against
// whatever it sits on.
describe("form control borders", () => {
  it.each(controlSurfaces)("reach 3:1 in %s against --%s", (theme, surface) => {
    expect(
      contrastRatio(
        colorToken("control-border", theme),
        colorToken(surface, theme),
      ),
    ).toBeGreaterThanOrEqual(3);
  });
});

// The select trigger changes its border to --subtle-foreground on hover; the
// hover colour must not drop below the resting border's 3:1.
describe("form control hover borders", () => {
  it.each(controlSurfaces)("reach 3:1 in %s against --%s", (theme, surface) => {
    expect(
      contrastRatio(
        colorToken("subtle-foreground", theme),
        colorToken(surface, theme),
      ),
    ).toBeGreaterThanOrEqual(3);
  });

  it("are not faded below the resting border", () => {
    const select = readFileSync(
      join(import.meta.dirname, "../components/ui/select.tsx"),
      "utf8",
    );
    expect(select).not.toMatch(/hover:border-[\w-]+\/\d+/);
  });
});

// The logo's mint must stand out from the page, and the moon's lit side from
// its dark side, or the o in the wordmark stops reading as a moon.
describe("logo colors", () => {
  it.each([
    ["dark", "background"],
    ["light", "background"],
    ["dark", "moon-shadow"],
    ["light", "moon-shadow"],
  ] as const)("--primary reaches 3:1 in %s against --%s", (theme, name) => {
    expect(
      contrastRatio(colorToken("primary", theme), colorToken(name, theme)),
    ).toBeGreaterThanOrEqual(3);
  });
});
