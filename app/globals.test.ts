// @vitest-environment node
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

const css = readFileSync(join(import.meta.dirname, "globals.css"), "utf8");

type Rgb = readonly [number, number, number];

const declaration = (name: string) => {
  const match = new RegExp(`--${name}:\\s*([^;]+);`).exec(css);
  if (!match?.[1]) throw new Error(`--${name} is not declared`);
  return match[1].trim();
};

const hexToken = (name: string): Rgb => {
  const hex = declaration(name);
  if (!/^#[0-9a-f]{6}$/i.test(hex)) throw new Error(`--${name} is not a hex`);
  const channel = (start: number) =>
    Number.parseInt(hex.slice(start, start + 2), 16);
  return [channel(1), channel(3), channel(5)];
};

// Resolves `color-mix(in srgb, var(--a) N%, var(--b))`, the only form the
// derived tokens use.
const mixedToken = (name: string): Rgb => {
  const match =
    /^color-mix\(\s*in srgb,\s*var\(--([\w-]+)\)\s+(\d+)%,\s*var\(--([\w-]+)\)\s*\)$/.exec(
      declaration(name),
    );
  if (!match?.[1] || !match[2] || !match[3]) {
    throw new Error(`--${name} is not an srgb color-mix of two tokens`);
  }
  const share = Number(match[2]) / 100;
  const [r1, g1, b1] = hexToken(match[1]);
  const [r2, g2, b2] = hexToken(match[3]);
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

// WCAG 1.4.11: the edge that identifies a form control needs 3:1 against
// whatever it sits on.
describe("form control borders", () => {
  it.each(["night-ink", "surface", "surface-raised"])(
    "reach 3:1 against --%s",
    (surface) => {
      expect(
        contrastRatio(mixedToken("control-border"), hexToken(surface)),
      ).toBeGreaterThanOrEqual(3);
    },
  );
});

// The select trigger brightens its border on hover; the hover colour must not
// drop below the resting border's 3:1.
describe("form control hover borders", () => {
  it.each(["night-ink", "surface", "surface-raised"])(
    "reach 3:1 against --%s",
    (surface) => {
      expect(
        contrastRatio(hexToken("dim-silver"), hexToken(surface)),
      ).toBeGreaterThanOrEqual(3);
    },
  );

  it("are not faded below the resting border", () => {
    const select = readFileSync(
      join(import.meta.dirname, "../components/ui/select.tsx"),
      "utf8",
    );
    expect(select).not.toMatch(/hover:border-[\w-]+\/\d+/);
  });
});
