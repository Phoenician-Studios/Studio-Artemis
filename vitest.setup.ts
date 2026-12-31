import "@testing-library/jest-dom/vitest";
import { cleanup } from "@testing-library/react";
import { afterEach, vi } from "vitest";

// jsdom has no ResizeObserver, and Radix Checkbox measures itself
// with one. Nothing in a test resizes, so it never needs to report.
vi.stubGlobal(
  "ResizeObserver",
  class {
    observe = () => undefined;
    unobserve = () => undefined;
    disconnect = () => undefined;
  },
);

// jsdom has no IntersectionObserver either. Nothing in a test scrolls into
// view, so it never needs to report. Assigned rather than stubbed: next/link
// checks for it once, so vi.unstubAllGlobals() must not take it away.
Object.assign(globalThis, {
  IntersectionObserver: class {
    observe = () => undefined;
    unobserve = () => undefined;
    disconnect = () => undefined;
  },
});

afterEach(() => {
  cleanup();
  // jsdom keeps one sessionStorage per file; a saved draft must not leak
  // into the next test.
  if (typeof sessionStorage !== "undefined") sessionStorage.clear();
});
