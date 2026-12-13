import { existsSync, readFileSync, readdirSync } from "node:fs";
import path from "node:path";
import { render, screen } from "@testing-library/react";
import type { ComponentType } from "react";
import { describe, expect, it } from "vitest";
import { z } from "zod";

// A navigation between portal pages re-renders only below the portal layout,
// which stays mounted, so the boundary in app/portal/loading.tsx never covers
// it. Each page below the overview needs its own, or the session check blocks
// the navigation (and the dev server logs "encountered uncached data").
const portalDirectory = path.join(process.cwd(), "app", "portal");

// Pages that redirect without reading the session have nothing to wait for.
const redirectOnlySegments = new Set(["work-items"]);

const findPageSegments = (): string[] =>
  readdirSync(portalDirectory, { recursive: true, encoding: "utf8" })
    .filter((entry) => path.basename(entry) === "page.tsx")
    .map((entry) => path.dirname(entry))
    .filter((segment) => segment !== ".")
    .filter((segment) => !redirectOnlySegments.has(segment))
    .sort();

const loadingModulePath = (segment: string) =>
  path.join(portalDirectory, segment, "loading.tsx");

const loadingModuleSchema = z.object({
  default: z.custom<ComponentType>((value) => typeof value === "function"),
});

describe("portal loading boundaries", () => {
  const segments = findPageSegments();

  // An empty scan would let every case below pass by running none.
  it("discovers top-level and nested page segments", () => {
    expect(segments).toContain("billing");
    expect(segments).toContain(path.join("payments", "[id]"));
  });

  it.each(segments)("%s has its own loading boundary", async (segment) => {
    const modulePath = loadingModulePath(segment);
    expect(existsSync(modulePath), `${modulePath} is missing`).toBe(true);

    const { default: Loading } = loadingModuleSchema.parse(
      await import(modulePath),
    );
    render(<Loading />);

    expect(screen.getByRole("status", { name: "Loading" })).toBeInTheDocument();
  });

  it.each([...redirectOnlySegments])(
    "%s still only redirects, without reading the session",
    (segment) => {
      const page = readFileSync(
        path.join(portalDirectory, segment, "page.tsx"),
        "utf8",
      );

      expect(page).not.toContain("requireUser");
    },
  );
});
