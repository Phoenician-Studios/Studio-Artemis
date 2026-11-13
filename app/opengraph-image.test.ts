// @vitest-environment node
import { describe, expect, it, vi } from "vitest";

const { readFile } = vi.hoisted(() => ({
  readFile: vi.fn(async () => Buffer.from("font")),
}));
vi.mock("node:fs/promises", () => ({ readFile, default: { readFile } }));

describe("opengraph-image", () => {
  // Next.js imports this module on every page render to read `alt` and
  // `size` for the metadata. Cloudflare Workers have no project files, so the
  // font may only be read when the image itself is rendered (at build time).
  it("reads nothing from disk when the module is imported", async () => {
    const image = await import("@/app/opengraph-image");

    expect(image.size).toEqual({ width: 1200, height: 630 });
    expect(readFile).not.toHaveBeenCalled();
  });
});
