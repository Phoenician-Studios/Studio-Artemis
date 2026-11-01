// @vitest-environment node
import { execFileSync } from "node:child_process";
import { describe, expect, it } from "vitest";

// Next.js keeps firebase-admin external, so production loads it with Node's
// `require()`. Vercel's function runtime cannot `require()` ES modules, so
// every module firebase-admin pulls in must ship a CommonJS build.
const requireWithoutEsmSupport = (specifier: string) =>
  execFileSync(
    process.execPath,
    [
      "--no-experimental-require-module",
      "-e",
      `require(${JSON.stringify(specifier)})`,
    ],
    { stdio: "pipe" },
  );

describe("firebase-admin in a CommonJS-only runtime", () => {
  it.each([
    "firebase-admin/app",
    "firebase-admin/auth",
    "firebase-admin/firestore",
  ])("loads %s", (specifier) => {
    expect(() => requireWithoutEsmSupport(specifier)).not.toThrow();
  });
});
